import { describe, expect, it } from "vitest";
import {
  productCreateSchema,
  productFormSchema,
  productInputErrorMessage,
  productUpdateSchema,
} from "./productInput";

const validProduct = {
  id: "on-whey-2lb",
  name: "وی گلد استاندارد",
  slug: "on-gold-standard-whey",
  description: "",
  price: 2_450_000,
  categorySlug: "protein",
  imageUrl: "/images/products/on-whey.webp",
  stock: 0,
  flavor: "",
  size: "",
};

function errorFor(input: unknown) {
  const result = productCreateSchema.safeParse(input);
  return result.success ? null : productInputErrorMessage(result.error);
}

describe("productCreateSchema", () => {
  it("accepts a valid product, with stock 0 allowed", () => {
    expect(productCreateSchema.safeParse(validProduct).success).toBe(true);
  });

  it("rejects a missing, zero, negative, fractional or non-number price", () => {
    for (const price of [undefined, 0, -1000, 99.5, "1000", null]) {
      expect(errorFor({ ...validProduct, price })).toContain("قیمت");
    }
  });

  it("rejects a negative, fractional or non-number stock", () => {
    for (const stock of [-1, 1.5, "5"]) {
      expect(errorFor({ ...validProduct, stock })).toContain("موجودی");
    }
  });

  it("rejects an id or slug that isn't lowercase-hyphenated", () => {
    expect(errorFor({ ...validProduct, id: "On Whey" })).toContain("شناسه");
    expect(errorFor({ ...validProduct, slug: "وی-گلد" })).toContain("اسلاگ");
    expect(errorFor({ ...validProduct, slug: { $ne: null } })).toContain("اسلاگ");
  });

  it("rejects an image path that doesn't start with /", () => {
    expect(errorFor({ ...validProduct, imageUrl: "images/x.webp" })).toContain("تصویر");
    expect(errorFor({ ...validProduct, imageUrl: "https://example.com/x.webp" })).toContain("تصویر");
  });

  it("gives a general message for a body that isn't an object", () => {
    expect(errorFor(null)).toBe("اطلاعات محصول نامعتبر است.");
  });
});

describe("productUpdateSchema", () => {
  it("accepts any subset of the fields and leaves the rest out", () => {
    const result = productUpdateSchema.safeParse({ price: 3_000_000 });
    expect(result.success && result.data).toEqual({ price: 3_000_000 });
  });

  it("still checks the fields that are sent", () => {
    expect(productUpdateSchema.safeParse({ price: -5 }).success).toBe(false);
    expect(productUpdateSchema.safeParse({ name: "" }).success).toBe(false);
  });
});

describe("productFormSchema", () => {
  // The admin form's fields, all text, as typed.
  const form = {
    id: "on-whey-2lb",
    name: " وی گلد استاندارد ",
    slug: "on-gold-standard-whey",
    categorySlug: "protein",
    price: "۱۲۰۰۰۰۰",
    stock: "5",
    flavor: "",
    size: "",
    brand: "",
    imageUrl: "/images/products/on-whey.webp",
    groupSlug: "",
    packProductIds: "",
    description: "",
    servingSize: "",
    nutritionFacts: "پروتئین: ۲۴ گرم\n\nکالری: ۱۲۰",
    usage: "",
    warnings: "",
    manufacturerClaims: "",
  };

  /** The message under each invalid field: its first one, as react-hook-form shows. */
  function fieldMessages(values: Partial<typeof form>) {
    const result = productFormSchema.safeParse({ ...form, ...values });
    const messages: Record<string, string> = {};
    for (const issue of result.error?.issues ?? []) {
      messages[String(issue.path[0])] ??= issue.message;
    }
    return messages;
  }

  it("turns the typed text into what the API takes", () => {
    const payload = productFormSchema.parse({ ...form, packProductIds: "on1، on2, on1" });
    expect(payload).toMatchObject({
      name: "وی گلد استاندارد",
      price: 1200000,
      stock: 5,
      nutritionFacts: [
        { label: "پروتئین", amount: "۲۴ گرم" },
        { label: "کالری", amount: "۱۲۰" },
      ],
      packProductIds: ["on1", "on2"],
    });
    // What the form produces, the create API accepts.
    expect(productCreateSchema.safeParse(payload).success).toBe(true);
  });

  it("puts a Persian message under every invalid field at once", () => {
    const messages = fieldMessages({
      id: "",
      name: "  ",
      slug: "Bad Slug",
      price: "0",
      stock: "abc",
      imageUrl: "images/x.webp",
      groupSlug: "Whey",
      packProductIds: "on1, ON2",
      nutritionFacts: "پروتئین ۲۴ گرم",
    });
    expect(messages).toEqual({
      id: "این فیلد الزامی است",
      name: "این فیلد الزامی است",
      slug: expect.stringContaining("اسلاگ باید"),
      price: expect.stringContaining("قیمت باید"),
      stock: "لطفاً یک عدد صحیح وارد کنید",
      imageUrl: expect.stringContaining("آدرس تصویر"),
      groupSlug: expect.stringContaining("گروه باید"),
      packProductIds: expect.stringContaining("شناسه‌ها باید"),
      nutritionFacts: expect.stringContaining("پروتئین ۲۴ گرم"),
    });
  });

  it("limits the optional fields to what the server stores", () => {
    expect(fieldMessages({ flavor: "x".repeat(61) })).toEqual({
      flavor: "متن واردشده بیش از حد طولانی است",
    });
    const elevenIds = Array.from({ length: 11 }, (_, index) => `p${index}`).join(",");
    expect(fieldMessages({ packProductIds: elevenIds })).toHaveProperty("packProductIds");
  });
});
