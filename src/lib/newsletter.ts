import { createHash, randomBytes } from "crypto";
import { z } from "zod";

// Double opt-in: signing up only sends a link to the address, and the
// address joins the newsletter when that link is used. Otherwise anyone
// could sign someone else up, or a typo would subscribe a stranger.
// The link works like a password reset link (src/lib/passwordReset.ts):
// 256 random bits, and only their SHA-256 hash is stored.

/** How long a confirmation link stays valid; unconfirmed sign-ups are deleted after it. */
export const NEWSLETTER_CONFIRM_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A pending sign-up gets a new link at most this often, so resubmitting the
 * form (by anyone, from anywhere) can't flood an inbox.
 */
export const NEWSLETTER_RESEND_AFTER_MS = 60 * 60 * 1000;

// 32 random bytes, hex-encoded.
const CONFIRM_TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export const newsletterConfirmSchema = z.object({
  token: z.string().regex(CONFIRM_TOKEN_PATTERN),
});

export function isConfirmTokenFormat(token: unknown): token is string {
  return typeof token === "string" && CONFIRM_TOKEN_PATTERN.test(token);
}

export function hashConfirmToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createConfirmToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashConfirmToken(token) };
}

/**
 * Whether a sign-up should get a (new) confirmation link: a new address, or
 * a pending one whose last link went out long enough ago. A confirmed
 * subscriber gets nothing; their subscription already stands.
 */
export function shouldSendConfirmation(
  existing: { confirmTokenHash?: string; confirmExpiresAt?: Date | string } | null,
  now: number = Date.now()
): boolean {
  if (!existing) return true;
  if (!existing.confirmTokenHash) return false;
  if (!existing.confirmExpiresAt) return true;
  const sentAt = new Date(existing.confirmExpiresAt).getTime() - NEWSLETTER_CONFIRM_TTL_MS;
  return now - sentAt >= NEWSLETTER_RESEND_AFTER_MS;
}

export function buildConfirmUrl(siteUrl: string, token: string): string {
  return `${siteUrl}/newsletter/confirm?token=${token}`;
}

export function buildNewsletterConfirmEmail(confirmUrl: string) {
  const days = (NEWSLETTER_CONFIRM_TTL_MS / 86_400_000).toLocaleString("fa-IR");
  const intro = "برای تکمیل عضویت در خبرنامه‌ی SK Supplement روی لینک زیر بزنید:";
  const expiry = `این لینک تا ${days} روز معتبر است.`;
  const ignore = "اگر شما در خبرنامه ثبت‌نام نکرده‌اید، این ایمیل را نادیده بگیرید؛ بدون تأیید، ایمیلی برایتان فرستاده نمی‌شود.";

  return {
    subject: "تأیید عضویت در خبرنامه‌ی SK Supplement",
    text: `${intro}\n${confirmUrl}\n\n${expiry}\n${ignore}`,
    html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8">
<p>${intro}</p>
<p><a href="${confirmUrl}" style="display:inline-block;background:#0284c7;color:#fff;padding:10px 20px;border-radius:4px;text-decoration:none">تأیید عضویت</a></p>
<p>${expiry}</p>
<p style="color:#71717a">${ignore}</p>
</div>`,
  };
}
