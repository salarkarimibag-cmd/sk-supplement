import { afterEach, describe, expect, it, vi } from "vitest";

// Stand-ins for the database, Resend and the alert, so nothing real runs.
const sendEmail = vi.fn();
const reportEmailFailure = vi.fn();
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendEmail }));
vi.mock("@/lib/alerts", () => ({ reportEmailFailure }));
vi.mock("@/models/Product", () => ({ ProductModel: { find: () => ({ lean: async () => [] }) } }));
vi.mock("@/models/User", () => ({
  UserModel: { find: () => ({ lean: async () => [{ email: "admin@example.com" }] }) },
}));

const { sendAdminOrderEmail, sendOrderEmail } = await import("./orderNotifications");

const order = {
  _id: "order-42",
  items: [{ productId: "p1", quantity: 1, unitPrice: 100_000 }],
  contact: { email: "ali@example.com", phone: "09123456789" },
  shippingAddress: { firstName: "علی", lastName: "رضایی" },
  totalPrice: 100_000,
  userId: null,
} as unknown as Parameters<typeof sendOrderEmail>[0];

afterEach(() => {
  sendEmail.mockReset();
  reportEmailFailure.mockReset();
});

describe("order emails", () => {
  it("send without reporting anything when Resend accepts them", async () => {
    sendEmail.mockResolvedValue(undefined);
    await sendOrderEmail(order, "paid");
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "ali@example.com" }));
    expect(reportEmailFailure).not.toHaveBeenCalled();
  });

  it("report a failed customer email for the order, without throwing", async () => {
    const error = new Error("Resend responded 422");
    sendEmail.mockRejectedValue(error);
    await expect(sendOrderEmail(order, "paid")).resolves.toBeUndefined();
    expect(reportEmailFailure).toHaveBeenCalledWith(
      { emailName: "customer:paid", orderId: "order-42" },
      error
    );
  });

  it("report a failed admin email for the order, without throwing", async () => {
    const error = new Error("timed out");
    sendEmail.mockRejectedValue(error);
    await expect(sendAdminOrderEmail(order, "paid")).resolves.toBeUndefined();
    expect(reportEmailFailure).toHaveBeenCalledWith(
      { emailName: "admin:paid", orderId: "order-42" },
      error
    );
  });
});
