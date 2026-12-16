import { describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_TTL_SECONDS,
  SESSION_TTL_SECONDS,
  isSessionRevoked,
  sessionTtlSeconds,
} from "./sessionRules";

const now = 1_800_000_000;
const customer = { isAdmin: false };
const admin = { isAdmin: true };

describe("sessionTtlSeconds", () => {
  it("gives admins 7 days and everyone else 30", () => {
    expect(sessionTtlSeconds(true)).toBe(ADMIN_SESSION_TTL_SECONDS);
    expect(sessionTtlSeconds(false)).toBe(SESSION_TTL_SECONDS);
    expect(ADMIN_SESSION_TTL_SECONDS).toBe(7 * 24 * 60 * 60);
  });
});

describe("isSessionRevoked", () => {
  it("keeps a session from before sessionVersion existed (both missing count as 0)", () => {
    expect(isSessionRevoked({ issuedAt: now - 60 }, customer, now)).toBe(false);
    expect(isSessionRevoked({ issuedAt: now - 60, version: 0 }, customer, now)).toBe(false);
  });

  it("refuses every session issued before a sign-out of every device", () => {
    const owner = { ...customer, sessionVersion: 1 };
    expect(isSessionRevoked({ issuedAt: now - 60 }, owner, now)).toBe(true);
    expect(isSessionRevoked({ issuedAt: now - 60, version: 0 }, owner, now)).toBe(true);
    expect(isSessionRevoked({ issuedAt: now, version: 1 }, owner, now)).toBe(false);
  });

  it("still refuses a session from before a password reset", () => {
    const owner = { ...customer, passwordChangedAt: new Date(now * 1000) };
    expect(isSessionRevoked({ issuedAt: now - 1 }, owner, now)).toBe(true);
    expect(isSessionRevoked({ issuedAt: now }, owner, now)).toBe(false);
  });

  it("refuses an admin session older than 7 days, whatever its cookie says", () => {
    expect(isSessionRevoked({ issuedAt: now - ADMIN_SESSION_TTL_SECONDS }, admin, now)).toBe(false);
    expect(isSessionRevoked({ issuedAt: now - ADMIN_SESSION_TTL_SECONDS - 1 }, admin, now)).toBe(true);
    expect(isSessionRevoked({}, admin, now)).toBe(true);
  });

  it("lets a customer keep a session up to the 30-day cookie lifetime", () => {
    expect(isSessionRevoked({ issuedAt: now - ADMIN_SESSION_TTL_SECONDS - 1 }, customer, now)).toBe(false);
  });
});
