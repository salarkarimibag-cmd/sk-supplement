import { z } from "zod";
import { toEnglishDigits } from "@/lib/cardPayment";
import { IRAN_PROVINCES } from "@/lib/shipping";
import { VALIDATION_MESSAGES, emailField, mobileField, requiredText } from "@/lib/validation";

// The buyer's contact and shipping fields, shared by the checkout form and
// the order API (orderRequestSchema), so the two can't drift apart. The
// Persian messages (most from src/lib/validation.ts) are what the form shows
// under each field.

// normalizeMobile moved to validation.ts, where registration uses it too;
// re-exported here so existing imports keep working.
export { normalizeMobile } from "@/lib/validation";

// Length limits, also used as the inputs' maxLength.
export const NAME_MAX_LENGTH = 100;
export const PLACE_MAX_LENGTH = 100;
export const ADDRESS_MAX_LENGTH = 500;

/** "۱۲۳۴۵-۶۷۸۹۰" → "1234567890": Persian digits converted, spaces and dashes removed. */
export function normalizePostalCode(value: string): string {
  return toEnglishDigits(value).replace(/[\s-]/g, "");
}

export const contactSchema = z.object({
  email: emailField,
  mobile: mobileField,
});

export const shippingAddressSchema = z.object({
  firstName: requiredText(NAME_MAX_LENGTH),
  lastName: requiredText(NAME_MAX_LENGTH),
  // One of a fixed list (chosen, not typed), since the shipping fee depends
  // on it: see src/lib/shipping.ts.
  province: z.enum(IRAN_PROVINCES, "استان را انتخاب کنید."),
  city: requiredText(PLACE_MAX_LENGTH),
  address: requiredText(ADDRESS_MAX_LENGTH),
  // Iranian postal codes are 10 digits.
  postalCode: z
    .string(VALIDATION_MESSAGES.required)
    .trim()
    .min(1, VALIDATION_MESSAGES.required)
    .transform(normalizePostalCode)
    .pipe(z.string().regex(/^\d{10}$/, "کد پستی باید ۱۰ رقم باشد.")),
});

// Only true passes: an order needs the buyer's agreement to the shop's terms.
export const acceptedTermsSchema = z.literal(true, "برای ثبت سفارش باید قوانین را بپذیرید.");
