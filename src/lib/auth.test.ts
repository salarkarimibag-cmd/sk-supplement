import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

// Stand-ins for the request's cookies and the database, so no Next.js
// request or MongoDB is needed.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined),
    set: (name: string, value: string) => cookieJar.set(name, value),
    delete: (name: string) => cookieJar.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
const storedUser: { _id: string; fullName: string; isAdmin: boolean; sessionVersion?: number } = {
  _id: "user-1",
  fullName: "علی",
  isAdmin: false,
};
const updateOne = vi.fn();
vi.mock("@/models/User", () => ({
  UserModel: {
    findById: () => ({ select: () => ({ lean: async () => storedUser }) }),
    updateOne: (...args: unknown[]) => updateOne(...args),
  },
}));

const { createSessionCookie, getSessionUser, revokeAllSessions, verifyPassword } = await import(
  "./auth"
);
const { ADMIN_SESSION_TTL_SECONDS, SESSION_TTL_SECONDS } = await import("./sessionRules");

const SECRET = "a-test-secret-that-is-32-bytes-!";
const customer = { id: "user-1", isAdmin: false };

/** The lifetime written into the session cookie's token (exp - iat). */
function tokenLifetimeSeconds(): number {
  const payload = JSON.parse(atob(cookieJar.get("session")!.split(".")[1]));
  return payload.exp - payload.iat;
}

beforeEach(() => {
  cookieJar.clear();
  vi.stubEnv("SESSION_SECRET", SECRET);
  storedUser.isAdmin = false;
  delete storedUser.sessionVersion;
  updateOne.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("verifyPassword", () => {
  // Cost 4 (bcrypt's lowest) keeps the test fast; compare reads the cost
  // from the hash itself.
  const hash = bcrypt.hashSync("correct horse", 4);

  it("accepts the right password and refuses a wrong one", async () => {
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong horse", hash)).toBe(false);
  });

  it("still runs bcrypt when there is no user, and refuses", async () => {
    const compare = vi.spyOn(bcrypt, "compare");
    expect(await verifyPassword("anything", undefined)).toBe(false);
    expect(compare).toHaveBeenCalledTimes(1);
  });
});

describe("session cookie", () => {
  it("reads back the session it created", async () => {
    await createSessionCookie(customer);
    expect(await getSessionUser()).toMatchObject({ id: "user-1" });
  });

  it("lasts 30 days for a customer and 7 for an admin", async () => {
    await createSessionCookie(customer);
    expect(tokenLifetimeSeconds()).toBe(SESSION_TTL_SECONDS);
    await createSessionCookie({ id: "user-1", isAdmin: true });
    expect(tokenLifetimeSeconds()).toBe(ADMIN_SESSION_TTL_SECONDS);
  });

  it("stops accepting a session once every session is revoked, and accepts a new one", async () => {
    await createSessionCookie(customer);
    const oldCookie = cookieJar.get("session")!;

    await revokeAllSessions("user-1");
    expect(updateOne).toHaveBeenCalledWith({ _id: "user-1" }, { $inc: { sessionVersion: 1 } });
    storedUser.sessionVersion = 1; // what the $inc did in the database
    expect(await getSessionUser()).toBeNull();

    await createSessionCookie({ ...customer, sessionVersion: 1 });
    expect(await getSessionUser()).toMatchObject({ id: "user-1" });
    cookieJar.set("session", oldCookie);
    expect(await getSessionUser()).toBeNull();
  });

  it("accepts a cookie from before session versions existed", async () => {
    const token = await new SignJWT({ userId: "user-1" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    cookieJar.set("session", token);
    expect(await getSessionUser()).toMatchObject({ id: "user-1" });
  });

  it("refuses a token signed with another algorithm, even with the right secret", async () => {
    const token = await new SignJWT({ userId: "user-1" })
      .setProtectedHeader({ alg: "HS512" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));
    cookieJar.set("session", token);
    expect(await getSessionUser()).toBeNull();
  });

  it("refuses to sign with a secret shorter than 32 bytes", async () => {
    vi.stubEnv("SESSION_SECRET", "too-short");
    await expect(createSessionCookie(customer)).rejects.toThrow(/at least 32 bytes/);
  });
});
