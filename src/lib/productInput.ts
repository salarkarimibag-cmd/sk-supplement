import { z } from "zod";
import { MAX_PACK_PRODUCTS, parsePackProductIds } from "@/lib/packs";
import { parseNutritionFacts } from "@/lib/productDetails";
import {
  VALIDATION_MESSAGES,
  optionalText,
  requiredText,
  wholeNumberText,
} from "@/lib/validation";

// Lowercase words joined by hyphens, like "on-gold-standard-whey": both
// appear in URLs, so nothing that would need escaping there.
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The longest product id an admin can save, so no longer id can exist. */
export const PRODUCT_ID_MAX_LENGTH = 100;

// The main fields of a product; brand, label details and group have their
// own schemas (productDetailsSchema, productGroupSchema). Each is checked as
// a string or number first, so a wrong type is a validation error (400),
// not a crash or a Mongoose cast error (500).
const productFieldsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().max(100).regex(slugPattern),
  description: z.string().trim().max(5000),
  // Prices are whole Toman.
  price: z.number().int().positive(),
  categorySlug: z.string().trim().min(1).max(100),
  // A path under public/: <Image> only accepts local paths here (no remote
  // hosts are configured), and any other value breaks every page that shows
  // the product.
  imageUrl: z.string().trim().max(500).regex(/^\/\S+$/),
  stock: z.number().int().min(0),
  // "" clears the field.
  flavor: z.string().trim().max(60),
  size: z.string().trim().max(60),
});

/** What an admin sends to create a product. */
export const productCreateSchema = productFieldsSchema.extend({
  id: z.string().trim().max(PRODUCT_ID_MAX_LENGTH).regex(slugPattern),
  description: productFieldsSchema.shape.description.optional(),
  flavor: productFieldsSchema.shape.flavor.optional(),
  size: productFieldsSchema.shape.size.optional(),
});

/**
 * What an admin sends to edit a product: any subset of the fields; the ones
 * left out keep their saved values. A product's `id` can't change (orders
 * and reviews point at it), so it isn't part of an edit and is ignored if sent.
 */
export const productUpdateSchema = productFieldsSchema.partial();

const FIELD_MESSAGES: Record<string, string> = {
  id: "شناسه باید با حروف انگلیسی کوچک، عدد و خط تیره باشد (مثلاً on-whey-2lb).",
  slug: "اسلاگ باید با حروف انگلیسی کوچک، عدد و خط تیره باشد (مثلاً on-gold-standard-whey).",
  name: "نام الزامی است و حداکثر ۲۰۰ حرف.",
  description: "توضیحات حداکثر ۵٬۰۰۰ حرف است.",
  price: "قیمت باید عددی صحیح و بیشتر از صفر (به تومان) باشد.",
  categorySlug: "دسته‌بندی را انتخاب کنید.",
  imageUrl: "آدرس تصویر باید با / شروع شود (مثلاً /images/products/on-whey.webp).",
  stock: "موجودی باید عددی صحیح و صفر یا بیشتر باشد.",
  flavor: "طعم حداکثر ۶۰ حرف است.",
  size: "سایز حداکثر ۶۰ حرف است.",
};

/** A Persian message naming the first invalid field of a failed product parse. */
export function productInputErrorMessage(error: z.ZodError): string {
  const field = error.issues[0]?.path[0];
  return (field !== undefined && FIELD_MESSAGES[String(field)]) || "اطلاعات محصول نامعتبر است.";
}

// --- The admin product form ---

/** Required, and lowercase words joined by hyphens (an id or a slug). */
function slugText(formatMessage: string) {
  return z
    .string()
    .trim()
    .min(1, VALIDATION_MESSAGES.required)
    .max(100, formatMessage)
    .regex(slugPattern, formatMessage);
}

const NUTRITION_LIMITS_MESSAGE =
  "ارزش غذایی حداکثر ۴۰ خط است؛ هر عنوان حداکثر ۶۰ و هر مقدار حداکثر ۴۰ حرف.";

/**
 * What the admin product form holds (text in every field) turned into what
 * the products API takes, with each rule's Persian message reported under
 * its own field. The limits are the API's (productCreateSchema,
 * productDetailsSchema, productGroupSchema, packContentsSchema), so what
 * passes here passes there; the server still checks everything again.
 */
export const productFormSchema = z.object({
  id: slugText(FIELD_MESSAGES.id),
  name: requiredText(200),
  slug: slugText(FIELD_MESSAGES.slug),
  categorySlug: z.string().min(1, FIELD_MESSAGES.categorySlug),
  price: wholeNumberText().pipe(z.number().positive(FIELD_MESSAGES.price)),
  stock: wholeNumberText(),
  flavor: optionalText(60),
  size: optionalText(60),
  brand: optionalText(60),
  imageUrl: requiredText(500).regex(/^\/\S+$/, FIELD_MESSAGES.imageUrl),
  groupSlug: optionalText(60).regex(
    /^([a-z0-9]+(-[a-z0-9]+)*)?$/,
    "گروه باید با حروف انگلیسی کوچک، عدد و خط تیره باشد (مثلاً whey-isolate)."
  ),
  // "on1, on2" → ["on1", "on2"]; see parsePackProductIds.
  packProductIds: z
    .string()
    .transform(parsePackProductIds)
    .pipe(
      z
        .array(
          z
            .string()
            .regex(slugPattern, "شناسه‌ها باید با حروف انگلیسی کوچک، عدد و خط تیره باشند (مثلاً on1, on2).")
        )
        .max(MAX_PACK_PRODUCTS, `یک پک حداکثر ${MAX_PACK_PRODUCTS.toLocaleString("fa-IR")} محصول دارد.`)
    ),
  description: optionalText(5000),
  servingSize: optionalText(100),
  // One "label: amount" per line → [{ label, amount }]; see parseNutritionFacts.
  nutritionFacts: z.string().transform((text, ctx) => {
    const { facts, invalidLines } = parseNutritionFacts(text);
    if (invalidLines.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `این خطوط باید به شکل «عنوان: مقدار» باشند: ${invalidLines.join("، ")}`,
      });
      return z.NEVER;
    }
    if (facts.length > 40 || facts.some((fact) => fact.label.length > 60 || fact.amount.length > 40)) {
      ctx.addIssue({ code: "custom", message: NUTRITION_LIMITS_MESSAGE });
      return z.NEVER;
    }
    return facts;
  }),
  usage: optionalText(2000),
  warnings: optionalText(2000),
  manufacturerClaims: optionalText(2000),
});
