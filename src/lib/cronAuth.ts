import { createHash, timingSafeEqual } from "crypto";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Whether a request to a cron route comes from Vercel, which sends
 * `Authorization: Bearer <CRON_SECRET>`. Without a secret nothing passes, so
 * a variable missing from the environment closes the route instead of
 * leaving it open to anyone.
 *
 * A plain `===` stops at the first character that differs, so how long it
 * takes hints at how much of a guess was right. timingSafeEqual always
 * compares every byte; it needs inputs of equal length, so it compares the
 * SHA-256 of each side, which also keeps the secret's length from showing.
 */
export function isCronAuthorized(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || authorization === null) return false;
  return timingSafeEqual(sha256(authorization), sha256(`Bearer ${secret}`));
}
