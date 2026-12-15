import { z } from "zod";
import { toEnglishDigits } from "@/lib/digits";

// The validation messages and field rules every form shares, so a field
// reads the same everywhere on the site. Forms use them through
// react-hook-form's zodResolver; API routes use the same schemas, so what
// the form lets through is what the server accepts.

export const VALIDATION_MESSAGES = {
  required: "این فیلد الزامی است",
  invalidEmail: "لطفاً یک ایمیل معتبر وارد کنید",
  invalidMobile: "شماره موبایل معتبر نیست (مثال: 09123456789)",
  passwordTooShort: "رمز عبور باید حداقل ۸ کاراکتر باشد",
  passwordTooLong: "رمز عبور بیش از حد طولانی است (حداکثر ۷۲ حرف انگلیسی یا ۳۶ حرف فارسی)",
  passwordMismatch: "رمز عبور و تکرار آن یکسان نیستند",
  tooLong: "متن واردشده بیش از حد طولانی است",
  wholeNumber: "لطفاً یک عدد صحیح وارد کنید",
} as const;

// The longest an email address can be (RFC 5321).
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
// bcrypt only uses the first 72 bytes of a password, so anything longer
// would silently be cut short. Bytes, not characters: in UTF-8 an English
// letter or digit is 1 byte but a Persian letter is 2, so a Persian
// password reaches the limit at 36 letters.
export const PASSWORD_MAX_BYTES = 72;

/** How many bytes bcrypt sees for this text (its UTF-8 length). */
export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}
export const FULL_NAME_MAX_LENGTH = 100;

/**
 * Brings the ways people write an Iranian mobile number to one form:
 * "۰۹۱۲ ۳۴۵ ۶۷۸۹", "+98 912 345 6789", "00989123456789" and "9123456789"
 * all become "09123456789". Anything else is returned as typed (digits
 * converted, spaces removed) for mobileField to reject.
 */
export function normalizeMobile(value: string): string {
  const digits = toEnglishDigits(value).replace(/[\s()-]/g, "");
  if (digits.startsWith("+98")) return `0${digits.slice(3)}`;
  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98") && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith("9") && digits.length === 10) return `0${digits}`;
  return digits;
}

// z.string(message) first: a missing or non-string value (a number, or an
// object such as {"$ne": null}) gets the "required" message instead of
// zod's English default, and never reaches .trim() or a MongoDB query.

/** Text that can't be blank (spaces alone don't count). */
export function requiredText(maxLength: number) {
  return z
    .string(VALIDATION_MESSAGES.required)
    .trim()
    .min(1, VALIDATION_MESSAGES.required)
    .max(maxLength, VALIDATION_MESSAGES.tooLong);
}

/** Text that may be left blank, up to a length. */
export function optionalText(maxLength: number) {
  return z.string().trim().max(maxLength, VALIDATION_MESSAGES.tooLong);
}

// Number fields hold text ("12", or "۱۲" typed with a Persian keyboard), so
// these turn it into a number for the API, or report it in Persian.

/** A required whole number (0 or more). */
export function wholeNumberText() {
  return z
    .string(VALIDATION_MESSAGES.required)
    .trim()
    .min(1, VALIDATION_MESSAGES.required)
    .transform(toEnglishDigits)
    .pipe(z.string().regex(/^\d+$/, VALIDATION_MESSAGES.wholeNumber))
    .transform(Number);
}

/** A whole number that may be left blank; blank becomes null ("not set"). */
export function optionalWholeNumberText() {
  return z
    .string()
    .trim()
    .transform(toEnglishDigits)
    .pipe(z.string().regex(/^\d*$/, VALIDATION_MESSAGES.wholeNumber))
    .transform((value) => (value === "" ? null : Number(value)));
}

/** Trimmed and lowercased, so "Ali@x.com " and "ali@x.com" are the same address. */
export const emailField = z
  .string(VALIDATION_MESSAGES.required)
  .trim()
  .toLowerCase()
  .min(1, VALIDATION_MESSAGES.required)
  .max(EMAIL_MAX_LENGTH, VALIDATION_MESSAGES.invalidEmail)
  .pipe(z.email(VALIDATION_MESSAGES.invalidEmail));

/** An Iranian mobile number, stored as "09xxxxxxxxx". */
export const mobileField = z
  .string(VALIDATION_MESSAGES.required)
  .trim()
  .min(1, VALIDATION_MESSAGES.required)
  .transform(normalizeMobile)
  .pipe(z.string().regex(/^09\d{9}$/, VALIDATION_MESSAGES.invalidMobile));

/** A new password (registration, reset). Not trimmed: a space can be part of it. */
export const newPasswordField = z
  .string(VALIDATION_MESSAGES.required)
  .min(1, VALIDATION_MESSAGES.required)
  .min(PASSWORD_MIN_LENGTH, VALIDATION_MESSAGES.passwordTooShort)
  .refine((value) => utf8ByteLength(value) <= PASSWORD_MAX_BYTES, VALIDATION_MESSAGES.passwordTooLong);

/**
 * An existing password (login, confirming a deletion): only required, since
 * accounts made under older rules must still be able to sign in.
 */
export const currentPasswordField = z
  .string(VALIDATION_MESSAGES.required)
  .min(1, VALIDATION_MESSAGES.required);

/** The "repeat password" field; checked against `password` by passwordsMatch. */
const confirmPasswordField = z
  .string(VALIDATION_MESSAGES.required)
  .min(1, VALIDATION_MESSAGES.required);

/** Adds the "passwords are the same" check, reported under confirmPassword. */
function passwordsMatch<S extends z.ZodType<{ password: string; confirmPassword: string }>>(
  schema: S
) {
  return schema.refine((values) => values.password === values.confirmPassword, {
    message: VALIDATION_MESSAGES.passwordMismatch,
    path: ["confirmPassword"],
  });
}

// --- Account forms ---

/** What the register API takes; the form adds confirmPassword on top. */
export const registerSchema = z.object({
  fullName: requiredText(FULL_NAME_MAX_LENGTH),
  email: emailField,
  phone: mobileField,
  password: newPasswordField,
});

export const registerFormSchema = passwordsMatch(
  registerSchema.extend({ confirmPassword: confirmPasswordField })
);

export const loginFormSchema = z.object({
  email: emailField,
  password: currentPasswordField,
});

export const forgotPasswordFormSchema = z.object({
  email: emailField,
});

export const resetPasswordFormSchema = passwordsMatch(
  z.object({ password: newPasswordField, confirmPassword: confirmPasswordField })
);

export const deleteAccountFormSchema = z.object({
  password: currentPasswordField,
});
