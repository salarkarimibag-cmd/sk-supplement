import { isSessionStale } from "@/lib/passwordReset";

// How long a login lasts. Admins get less: their session can change
// products, orders and prices, so a stolen admin cookie should stop working
// sooner.
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function sessionTtlSeconds(isAdmin: boolean): number {
  return isAdmin ? ADMIN_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS;
}

/** What a session cookie says about itself, once its signature checks out. */
export interface SessionClaims {
  /** JWT `iat`, in seconds. */
  issuedAt?: number;
  /** The user's sessionVersion when it was issued; missing on older cookies. */
  version?: number;
}

/** The parts of the user that decide whether their sessions still count. */
export interface SessionOwner {
  isAdmin: boolean;
  passwordChangedAt?: Date | string;
  /** Raised by "sign out of every device"; missing means it never was (0). */
  sessionVersion?: number;
}

/**
 * Whether a correctly signed, unexpired session must still be refused:
 * - the password was reset after it was issued (isSessionStale);
 * - the user signed out of every device after it was issued: their
 *   sessionVersion has moved past the one in the cookie;
 * - it's an admin's and older than the admin lifetime. Checked here and not
 *   only through the cookie's expiry, so a 30-day cookie from before someone
 *   was made an admin doesn't keep working for 30 days.
 */
export function isSessionRevoked(
  claims: SessionClaims,
  owner: SessionOwner,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): boolean {
  if (isSessionStale(claims.issuedAt, owner.passwordChangedAt)) return true;
  if ((claims.version ?? 0) !== (owner.sessionVersion ?? 0)) return true;
  if (owner.isAdmin) {
    if (claims.issuedAt === undefined) return true;
    if (nowSeconds - claims.issuedAt > ADMIN_SESSION_TTL_SECONDS) return true;
  }
  return false;
}
