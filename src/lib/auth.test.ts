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
const storedUser = { _id: "user-1", fullName: "علی", isAdmin: false };
vi.mock("@/models/User", () => ({
  UserModel: { findById: () => ({ select: () => ({ lean: async () => storedUser }) }) },
}));

const { createSessionCookie, getSessionUser, verifyPassword } = await import("./auth");

const SECRET = "a-test-secret-that-is-32-bytes-!";

beforeEach(() => {
  cookieJar.clear();
  vi.stubEnv("SESSION_SECRET", SECRET);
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
    await createSessionCookie("user-1");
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
    await expect(createSessionCookie("user-1")).rejects.toThrow(/at least 32 bytes/);
  });
});
