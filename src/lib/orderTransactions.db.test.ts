import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it, vi } from "vitest";

// Emails go out after the response (after()), which needs a request; these
// tests only look at the database.
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/orderNotifications", () => ({
  sendOrderEmail: async () => {},
  sendAdminOrderEmail: async () => {},
}));

import { connectToDatabase, withTransaction } from "@/lib/db";
import { PENDING_HOLD_MS } from "@/lib/discounts";
import { onOrderCancelled, releaseExpiredReservations } from "@/lib/orderLifecycle";
import { markZarinPalOrderFailed, markZarinPalOrderPaid } from "@/lib/zarinpalOrders";
import { DiscountCodeModel } from "@/models/DiscountCode";
import { OrderModel } from "@/models/Order";
import { ProductModel } from "@/models/Product";

// One product with 8 left, after each test order below reserved 2 of it.
const STOCK = 8;
const items = [{ productId: "p1", name: "P1", quantity: 2, unitPrice: 100 }];

function createPendingOrder(authority: string, fields: object = {}) {
  return OrderModel.create({
    items,
    contact: { email: "buyer@example.com", mobile: "09120000000" },
    shippingAddress: {
      firstName: "a",
      lastName: "b",
      province: "p",
      city: "c",
      address: "x",
      postalCode: "1234567890",
    },
    totalPrice: 200,
    paymentMethod: "zarinpal",
    status: "pending",
    paymentAuthority: authority,
    stockReserved: true,
    discountCode: "OFF",
    ...fields,
  });
}

function getProduct() {
  return ProductModel.findOne({ id: "p1" }, { _id: 0, stock: 1, salesCount: 1 }).lean();
}

async function getUsedCount() {
  const code = await DiscountCodeModel.findOne({ code: "OFF" }).lean<{ usedCount: number }>();
  return code?.usedCount;
}

function getOrder(authority: string) {
  return OrderModel.findOne({ paymentAuthority: authority }).lean();
}

beforeAll(async () => {
  process.env.MONGODB_URI = inject("mongoUri");
  process.env.MONGODB_DB = "order-transactions-test";
  await connectToDatabase();
  // Unique indexes must exist before the tests race on them.
  await Promise.all([OrderModel.init(), ProductModel.init(), DiscountCodeModel.init()]);
});

afterAll(() => mongoose.disconnect());

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([
    OrderModel.deleteMany({}),
    ProductModel.deleteMany({}),
    DiscountCodeModel.deleteMany({}),
  ]);
  await ProductModel.collection.insertOne({ id: "p1", name: "P1", stock: STOCK, salesCount: 0 });
  await DiscountCodeModel.create({ code: "OFF", type: "percent", value: 10, usedCount: 0 });
});

describe("paying a ZarinPal order", () => {
  it("counts the sale and the discount code", async () => {
    await createPendingOrder("A1");
    await markZarinPalOrderPaid("A1", 111);

    expect((await getOrder("A1"))?.status).toBe("paid");
    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 2 });
    expect(await getUsedCount()).toBe(1);
  });

  it("undoes the status change when a side effect fails, so a retry still works", async () => {
    await createPendingOrder("A2");
    vi.spyOn(DiscountCodeModel, "updateOne").mockImplementationOnce(() => {
      throw new Error("discount update failed");
    });

    await expect(markZarinPalOrderPaid("A2", 222)).rejects.toThrow("discount update failed");
    const order = await getOrder("A2");
    expect(order?.status).toBe("pending");
    expect(order?.paymentRefId).toBeUndefined();
    // The sale was recorded before the failure, and rolled back with it.
    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 0 });
    expect(await getUsedCount()).toBe(0);

    vi.restoreAllMocks();
    await markZarinPalOrderPaid("A2", 222);
    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 2 });
    expect(await getUsedCount()).toBe(1);
  });

  it("counts an order once when it is paid by several requests at once", async () => {
    await createPendingOrder("A3");
    await Promise.all([
      markZarinPalOrderPaid("A3", 1),
      markZarinPalOrderPaid("A3", 1),
      markZarinPalOrderPaid("A3", 1),
    ]);

    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 2 });
    expect(await getUsedCount()).toBe(1);
  });

  it("counts every order when several orders of one product are paid at once", async () => {
    const authorities = ["B1", "B2", "B3", "B4"];
    await Promise.all(authorities.map((authority) => createPendingOrder(authority)));
    await Promise.all(authorities.map((authority, i) => markZarinPalOrderPaid(authority, i + 1)));

    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 8 });
    expect(await getUsedCount()).toBe(4);
  });

  it("takes the stock of a late payment without a reservation, and reports what it oversold", async () => {
    await ProductModel.updateOne({ id: "p1" }, { stock: 1 });
    await createPendingOrder("L1", { stockReserved: false });

    expect(await markZarinPalOrderPaid("L1", 5)).toEqual(["P1"]);
    expect(await getProduct()).toEqual({ stock: -1, salesCount: 2 });
  });
});

describe("failing and cancelling orders", () => {
  it("gives a failed order's reserved stock back once", async () => {
    await createPendingOrder("F1");
    await Promise.all([markZarinPalOrderFailed("F1"), markZarinPalOrderFailed("F1")]);

    expect((await getOrder("F1"))?.status).toBe("failed");
    expect(await getProduct()).toEqual({ stock: STOCK + 2, salesCount: 0 });
  });

  it("undoes a paid order's sale and code use when it is cancelled", async () => {
    await createPendingOrder("C1");
    await markZarinPalOrderPaid("C1", 9);
    const paid = await getOrder("C1");
    await withTransaction((session) => onOrderCancelled(paid!, session));

    expect(await getProduct()).toEqual({ stock: STOCK + 2, salesCount: 0 });
    expect(await getUsedCount()).toBe(0);
  });
});

describe("releaseExpiredReservations", () => {
  it("keeps an order's reservation when giving the stock back fails, and releases it next time", async () => {
    await createPendingOrder("E1");
    await createPendingOrder("E2");
    const expired = new Date(Date.now() - PENDING_HOLD_MS - 60_000);
    await OrderModel.collection.updateMany({}, { $set: { createdAt: expired } });

    vi.spyOn(ProductModel, "bulkWrite").mockImplementationOnce(() => {
      throw new Error("stock update failed");
    });
    await expect(releaseExpiredReservations()).rejects.toThrow("stock update failed");
    expect(await OrderModel.countDocuments({ stockReserved: true })).toBe(2);
    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 0 });

    vi.restoreAllMocks();
    // Several sweeps at once still release each order once.
    await Promise.all([
      releaseExpiredReservations(),
      releaseExpiredReservations(),
      releaseExpiredReservations(),
    ]);
    expect(await OrderModel.countDocuments({ stockReserved: true })).toBe(0);
    expect(await getProduct()).toEqual({ stock: STOCK + 4, salesCount: 0 });
  });

  it("opens no transaction when nothing has expired", async () => {
    await createPendingOrder("N1");
    const { connection } = await connectToDatabase();
    const transaction = vi.spyOn(connection, "transaction");

    await releaseExpiredReservations();

    expect(transaction).not.toHaveBeenCalled();
    expect(await getProduct()).toEqual({ stock: STOCK, salesCount: 0 });
  });
});

describe("the paymentAuthority index", () => {
  it("refuses a second order with the same ZarinPal authority", async () => {
    await createPendingOrder("A1");
    await expect(createPendingOrder("A1")).rejects.toMatchObject({ code: 11000 });
  });

  it("allows any number of card orders, which have no authority", async () => {
    const card = { paymentMethod: "card", paymentAuthority: undefined };
    await createPendingOrder("", card);
    await createPendingOrder("", card);
    expect(await OrderModel.countDocuments({ paymentMethod: "card" })).toBe(2);
  });
});
