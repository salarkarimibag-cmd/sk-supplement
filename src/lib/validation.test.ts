import { describe, expect, it } from "vitest";
import {
  VALIDATION_MESSAGES,
  emailField,
  loginFormSchema,
  mobileField,
  newPasswordField,
  normalizeMobile,
  registerFormSchema,
  registerSchema,
  requiredText,
  resetPasswordFormSchema,
} from "./validation";

/** The first message zod reports, which is the one a form shows. */
function firstMessage(result: { error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("requiredText", () => {
  const field = requiredText(5);

  it("treats empty, blank and missing values as required", () => {
    for (const value of ["", "   ", undefined, 42]) {
      expect(firstMessage(field.safeParse(value))).toBe(VALIDATION_MESSAGES.required);
    }
  });

  it("trims and enforces the length limit", () => {
    expect(field.parse("  علی ")).toBe("علی");
    expect(firstMessage(field.safeParse("abcdef"))).toBe(VALIDATION_MESSAGES.tooLong);
  });
});

describe("emailField", () => {
  it("normalizes a valid email", () => {
    expect(emailField.parse(" Ali@Example.COM ")).toBe("ali@example.com");
  });

  it("says required when empty and invalid otherwise, in Persian", () => {
    expect(firstMessage(emailField.safeParse(""))).toBe(VALIDATION_MESSAGES.required);
    expect(firstMessage(emailField.safeParse("ali@"))).toBe(VALIDATION_MESSAGES.invalidEmail);
  });
});

describe("normalizeMobile", () => {
  it("brings the usual ways of writing a mobile number to 09xxxxxxxxx", () => {
    expect(normalizeMobile("09123456789")).toBe("09123456789");
    expect(normalizeMobile("۰۹۱۲ ۳۴۵ ۶۷۸۹")).toBe("09123456789");
    expect(normalizeMobile("+98 912 345 6789")).toBe("09123456789");
    expect(normalizeMobile("00989123456789")).toBe("09123456789");
    expect(normalizeMobile("989123456789")).toBe("09123456789");
    expect(normalizeMobile("9123456789")).toBe("09123456789");
    expect(normalizeMobile("0912-345-6789")).toBe("09123456789");
  });
});

describe("mobileField", () => {
  it("accepts the usual ways of writing a mobile number", () => {
    expect(mobileField.parse("۰۹۱۲ ۳۴۵ ۶۷۸۹")).toBe("09123456789");
    expect(mobileField.parse("+98 912 345 6789")).toBe("09123456789");
  });

  it("rejects anything else with the example message", () => {
    expect(firstMessage(mobileField.safeParse(""))).toBe(VALIDATION_MESSAGES.required);
    for (const value of ["0912345678", "02112345678", "abcdefghijk"]) {
      expect(firstMessage(mobileField.safeParse(value))).toBe(VALIDATION_MESSAGES.invalidMobile);
    }
  });
});

describe("newPasswordField", () => {
  it("needs 8 to 72 characters", () => {
    expect(firstMessage(newPasswordField.safeParse(""))).toBe(VALIDATION_MESSAGES.required);
    expect(firstMessage(newPasswordField.safeParse("1234567"))).toBe(
      VALIDATION_MESSAGES.passwordTooShort
    );
    expect(newPasswordField.safeParse("12345678").success).toBe(true);
    expect(firstMessage(newPasswordField.safeParse("x".repeat(73)))).toBe(
      VALIDATION_MESSAGES.passwordTooLong
    );
  });

  it("counts bytes, as bcrypt does, so a Persian letter counts twice", () => {
    expect(newPasswordField.safeParse("x".repeat(72)).success).toBe(true);
    expect(newPasswordField.safeParse("س".repeat(36)).success).toBe(true);
    expect(firstMessage(newPasswordField.safeParse("س".repeat(37)))).toBe(
      VALIDATION_MESSAGES.passwordTooLong
    );
    // 70 English letters plus one Persian letter: 71 characters, 72 bytes.
    expect(newPasswordField.safeParse(`${"x".repeat(70)}س`).success).toBe(true);
    expect(newPasswordField.safeParse(`${"x".repeat(71)}س`).success).toBe(false);
  });
});

const registration = {
  fullName: "علی رضایی",
  email: "ali@example.com",
  phone: "09123456789",
  password: "12345678",
};

describe("registerSchema (the register API)", () => {
  it("accepts a valid registration and normalizes the phone", () => {
    expect(registerSchema.parse({ ...registration, phone: "۹۱۲۳۴۵۶۷۸۹" }).phone).toBe(
      "09123456789"
    );
  });

  it("rejects a phone that isn't an Iranian mobile number", () => {
    expect(registerSchema.safeParse({ ...registration, phone: "1234567890" }).success).toBe(false);
  });
});

describe("password confirmation", () => {
  it("reports a mismatch under confirmPassword", () => {
    const result = registerFormSchema.safeParse({ ...registration, confirmPassword: "87654321" });
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ["confirmPassword"],
        message: VALIDATION_MESSAGES.passwordMismatch,
      }),
    ]);
  });

  it("passes when both match", () => {
    expect(
      resetPasswordFormSchema.safeParse({ password: "12345678", confirmPassword: "12345678" })
        .success
    ).toBe(true);
  });
});

describe("loginFormSchema", () => {
  it("only requires a password, so accounts with older, shorter passwords can sign in", () => {
    expect(loginFormSchema.safeParse({ email: "ali@example.com", password: "123" }).success).toBe(
      true
    );
  });
});
