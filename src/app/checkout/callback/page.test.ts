import { afterEach, describe, expect, it, vi } from "vitest";
import type { PaymentInquiry } from "@/lib/zarinpal";

// The page with its database, ZarinPal and order updates replaced by mocks,
// so each test decides what the order and ZarinPal look like.
const findOne = vi.fn();
const inquire = vi.fn<(authority: string) => Promise<PaymentInquiry>>();
const verify = vi.fn();
const markFailed = vi.fn();
const markPaid = vi.fn();

vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/Order", () => ({
  OrderModel: { findOne: (filter: unknown) => ({ lean: () => findOne(filter) }) },
}));
vi.mock("@/lib/zarinpal", () => ({
  inquireZarinPalPayment: inquire,
  verifyZarinPalPayment: verify,
}));
vi.mock("@/lib/zarinpalOrders", () => ({
  markZarinPalOrderFailed: markFailed,
  markZarinPalOrderPaid: markPaid,
}));
// A client component (it clears the cart); only its props matter here.
vi.mock("@/components/checkout/PaymentResult", () => ({ default: () => null }));

const { default: CheckoutCallbackPage } = await import("./page");

afterEach(() => vi.clearAllMocks());

const pendingOrder = { _id: "o1", status: "pending", totalPrice: 1000, paymentAuthority: "A1" };

async function render(query: Record<string, string>) {
  findOne.mockResolvedValue(pendingOrder);
  const element = await CheckoutCallbackPage({
    params: Promise.resolve({}),
    searchParams: Promise.resolve(query),
  } as Parameters<typeof CheckoutCallbackPage>[0]);
  return element.props as { success: boolean; refId?: number; message?: string };
}

describe("checkout callback with Status=NOK", () => {
  it("fails the order when ZarinPal confirms it was not paid", async () => {
    inquire.mockResolvedValue("failed");
    const result = await render({ Authority: "A1", Status: "NOK" });
    expect(markFailed).toHaveBeenCalledWith("A1");
    expect(verify).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
  });

  it("verifies and records the payment when ZarinPal says it was paid", async () => {
    inquire.mockResolvedValue("paid");
    verify.mockResolvedValue({ ok: true, refId: 42 });
    const result = await render({ Authority: "A1", Status: "NOK" });
    expect(verify).toHaveBeenCalledWith({ amountToman: 1000, authority: "A1" });
    expect(markPaid).toHaveBeenCalledWith("A1", 42);
    expect(markFailed).not.toHaveBeenCalled();
    expect(result).toMatchObject({ success: true, refId: 42 });
  });

  it.each<PaymentInquiry>(["in_bank", "unknown"])(
    "leaves the order pending when ZarinPal answers %s",
    async (inquiry) => {
      inquire.mockResolvedValue(inquiry);
      const result = await render({ Authority: "A1", Status: "NOK" });
      expect(markFailed).not.toHaveBeenCalled();
      expect(markPaid).not.toHaveBeenCalled();
      expect(verify).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
    }
  );

  it("treats a missing Status like NOK", async () => {
    inquire.mockResolvedValue("failed");
    await render({ Authority: "A1" });
    expect(inquire).toHaveBeenCalledWith("A1");
    expect(markFailed).toHaveBeenCalledWith("A1");
  });
});

describe("checkout callback with Status=OK", () => {
  it("verifies without asking the inquiry endpoint first", async () => {
    verify.mockResolvedValue({ ok: true, refId: 7 });
    const result = await render({ Authority: "A1", Status: "OK" });
    expect(inquire).not.toHaveBeenCalled();
    expect(markPaid).toHaveBeenCalledWith("A1", 7);
    expect(result.success).toBe(true);
  });
});
