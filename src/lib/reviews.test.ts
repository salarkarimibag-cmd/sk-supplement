import { describe, expect, it, vi } from "vitest";

// reviews also reads the database; only its schema is tested here, so the
// database modules are stand-ins.
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/Order", () => ({ OrderModel: {} }));
vi.mock("@/models/Product", () => ({ ProductModel: {} }));
vi.mock("@/models/Review", () => ({ ReviewModel: {} }));

const { reviewApprovalSchema } = await import("./reviews");

describe("reviewApprovalSchema", () => {
  it("accepts true or false", () => {
    expect(reviewApprovalSchema.safeParse({ approved: true }).success).toBe(true);
    expect(reviewApprovalSchema.safeParse({ approved: false }).success).toBe(true);
  });

  it("rejects anything but a boolean", () => {
    for (const body of [{}, { approved: "true" }, { approved: 1 }, null]) {
      expect(reviewApprovalSchema.safeParse(body).success).toBe(false);
    }
  });
});
