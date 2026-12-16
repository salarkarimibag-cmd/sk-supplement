import { describe, expect, it } from "vitest";
import {
  NEWSLETTER_CONFIRM_TTL_MS,
  NEWSLETTER_RESEND_AFTER_MS,
  buildConfirmUrl,
  buildNewsletterConfirmEmail,
  createConfirmToken,
  hashConfirmToken,
  isConfirmTokenFormat,
  newsletterConfirmSchema,
  shouldSendConfirmation,
} from "./newsletter";

const now = Date.UTC(2026, 11, 16, 12);
/** A pending sign-up whose link was sent `agoMs` before now. */
function pendingSentAgo(agoMs: number) {
  return { confirmTokenHash: "h", confirmExpiresAt: new Date(now - agoMs + NEWSLETTER_CONFIRM_TTL_MS) };
}

describe("confirmation tokens", () => {
  it("are 64 hex characters, and only their hash is kept", () => {
    const { token, tokenHash } = createConfirmToken();
    expect(isConfirmTokenFormat(token)).toBe(true);
    expect(tokenHash).toBe(hashConfirmToken(token));
    expect(tokenHash).not.toBe(token);
    expect(createConfirmToken().token).not.toBe(token);
  });

  it("refuse anything else, including operators instead of a string", () => {
    for (const token of ["", "abc", "G".repeat(64), { $ne: null }, null]) {
      expect(isConfirmTokenFormat(token)).toBe(false);
      expect(newsletterConfirmSchema.safeParse({ token }).success).toBe(false);
    }
  });
});

describe("shouldSendConfirmation", () => {
  it("sends to a new address", () => {
    expect(shouldSendConfirmation(null, now)).toBe(true);
  });

  it("sends nothing to a confirmed subscriber, old ones (no token) included", () => {
    expect(shouldSendConfirmation({}, now)).toBe(false);
    expect(shouldSendConfirmation({ confirmTokenHash: undefined }, now)).toBe(false);
  });

  it("resends to a pending sign-up at most once an hour", () => {
    expect(shouldSendConfirmation(pendingSentAgo(60 * 1000), now)).toBe(false);
    expect(shouldSendConfirmation(pendingSentAgo(NEWSLETTER_RESEND_AFTER_MS - 1), now)).toBe(false);
    expect(shouldSendConfirmation(pendingSentAgo(NEWSLETTER_RESEND_AFTER_MS), now)).toBe(true);
  });
});

describe("the confirmation email", () => {
  it("links to the confirmation page with the token and says how long it lasts", () => {
    const url = buildConfirmUrl("https://sksupplement.shop", "a".repeat(64));
    expect(url).toBe(`https://sksupplement.shop/newsletter/confirm?token=${"a".repeat(64)}`);
    const email = buildNewsletterConfirmEmail(url);
    expect(email.text).toContain(url);
    expect(email.html).toContain(`href="${url}"`);
    expect(email.text).toContain("۷ روز");
  });
});
