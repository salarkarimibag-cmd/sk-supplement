import { describe, expect, it, vi } from "vitest";

// orderDraft also builds orders from the database; only its schema is tested
// here, so the database modules are stand-ins.
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/Product", () => ({ ProductModel: {} }));

const { orderRequestSchema } = await import("./orderDraft");
const { DISCOUNT_CODE_MAX_LENGTH } = await import("./discounts");
const { PRODUCT_ID_MAX_LENGTH } = await import("./productInput");

const items = orderRequestSchema.shape.items;
const discountCode = orderRequestSchema.shape.discountCode;

describe("orderRequestSchema caps what no product or code could be", () => {
  it("accepts a product id up to the longest an admin can save", () => {
    const id = "a".repeat(PRODUCT_ID_MAX_LENGTH);
    expect(items.safeParse([{ productId: id, quantity: 1 }]).success).toBe(true);
    expect(items.safeParse([{ productId: `${id}a`, quantity: 1 }]).success).toBe(false);
  });

  it("accepts a discount code up to the longest an admin can save", () => {
    const code = "A".repeat(DISCOUNT_CODE_MAX_LENGTH);
    expect(discountCode.safeParse(code).success).toBe(true);
    expect(discountCode.safeParse(`${code}A`).success).toBe(false);
  });

  it("measures the code after trimming, as it is saved", () => {
    const code = ` ${"A".repeat(DISCOUNT_CODE_MAX_LENGTH)} `;
    expect(discountCode.safeParse(code).success).toBe(true);
  });
});
