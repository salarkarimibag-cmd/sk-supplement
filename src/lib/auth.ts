import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { connectToDatabase } from "@/lib/db";
import { isSessionRevoked, sessionTtlSeconds, type SessionClaims } from "@/lib/sessionRules";
import { UserModel } from "@/models/User";

const SESSION_COOKIE = "session";
// The only algorithm sessions are signed with, and so the only one accepted.
const SESSION_ALGORITHM = "HS256";
// HS256 needs a key at least as long as its 256-bit (32-byte) output to be
// as strong as it can be; a short secret could be guessed offline from one
// session cookie.
const SESSION_SECRET_MIN_BYTES = 32;

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not set. Add it to .env.local (see .env.example).");
  }
  const key = new TextEncoder().encode(secret);
  if (key.length < SESSION_SECRET_MIN_BYTES) {
    throw new Error(
      `SESSION_SECRET must be at least ${SESSION_SECRET_MIN_BYTES} bytes long. Generate one as shown in .env.example.`
    );
  }
  return key;
}

const BCRYPT_COST = 10;

// A hash of a random password no one knows, at the same cost as real ones.
// Comparing against it when an email has no account makes that answer take
// as long as a wrong password, so the response time doesn't tell an attacker
// which emails are registered.
const DUMMY_PASSWORD_HASH = "$2b$10$uzJI6RuJSO2F2R1CJzxGDuB33V4Y1nRd0OJUBBXR464jgxGtrQl9S";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Checks a password against a user's hash. Pass `undefined` when no user was
 * found: the check still runs (against a dummy hash) and returns false, so
 * both cases take the same time.
 */
export async function verifyPassword(password: string, hash: string | undefined): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? DUMMY_PASSWORD_HASH);
  return hash !== undefined && matches;
}

/** Who a session is for: enough to sign it and to pick its lifetime. */
interface SessionSubject {
  id: string;
  isAdmin: boolean;
  sessionVersion?: number;
}

/**
 * Signs `user` in on this browser. The cookie carries the user's current
 * sessionVersion (`sv`), so revokeAllSessions() can void it later, and lasts
 * 7 days for an admin, 30 for everyone else.
 */
export async function createSessionCookie(user: SessionSubject): Promise<void> {
  const ttlSeconds = sessionTtlSeconds(user.isAdmin);
  const token = await new SignJWT({ userId: user.id, sv: user.sessionVersion ?? 0 })
    .setProtectedHeader({ alg: SESSION_ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(getSecretKey());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ttlSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/**
 * Signs the user out of every device: raising sessionVersion makes every
 * cookie issued so far stop matching (see isSessionRevoked). This browser's
 * cookie is one of them, so the caller should clear it too.
 */
export async function revokeAllSessions(userId: string): Promise<void> {
  await connectToDatabase();
  await UserModel.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
}

async function getSession(): Promise<({ userId: string } & SessionClaims) | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: [SESSION_ALGORITHM],
    });
    if (typeof payload.userId !== "string") return null;
    return {
      userId: payload.userId,
      issuedAt: payload.iat,
      version: typeof payload.sv === "number" ? payload.sv : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Reads the session cookie (if any) and loads the matching user, without the
 * password hash.
 *
 * Wrapped in React's cache(): when several parts of a page (a layout and
 * requireAdmin, say) ask for the user while rendering one request, the
 * database is queried once and they all get the same result. The
 * memo lasts for that one server render only, so nothing is shared between
 * requests or users. Route handlers aren't a render, so there every call
 * still runs.
 */
export const getSessionUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;

  await connectToDatabase();
  const user = await UserModel.findById(session.userId).select("-passwordHash").lean();
  if (!user) return null;
  if (isSessionRevoked(session, user)) return null;

  // `.lean()` skips Mongoose's `id` virtual (it only exists on hydrated
  // documents, or with the mongoose-lean-virtuals plugin, which isn't
  // installed here), so it has to be added back manually.
  return { ...user, id: String(user._id) };
});

/**
 * For admin API routes: returns the admin user, or a ready error Response
 * for the route to return as is:
 * - 401 when nobody is logged in (who are you? log in first),
 * - 403 when someone is logged in but isn't an admin (we know who you are,
 *   and you may not do this).
 *
 *   const admin = await requireAdminApi();
 *   if (admin instanceof Response) return admin;
 *
 * Admin pages use requireAdmin() below instead, which answers with a 404 so
 * the admin area isn't revealed.
 */
export async function requireAdminApi() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ message: "ابتدا وارد حساب خود شوید." }, { status: 401 });
  }
  if (!user.isAdmin) {
    return Response.json({ message: "دسترسی غیرمجاز." }, { status: 403 });
  }
  return user;
}

/**
 * For admin pages: sends a visitor who isn't logged in to the login page and
 * gives anyone else who isn't an admin a 404. Each admin page must call this
 * itself, before loading any data: the check in admin/layout.tsx only
 * decides what the layout shows, and doesn't stop the page from rendering
 * (see "Layouts and auth checks" in Next.js's authentication guide).
 */
export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) redirect("/account/login");
  if (!user.isAdmin) notFound();
  return user;
}
