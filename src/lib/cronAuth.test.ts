import { describe, expect, it, vi } from "vitest";

// The real crypto, with timingSafeEqual watched so the tests can see it's used.
vi.mock("crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("crypto")>();
  return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});

const { timingSafeEqual } = await import("crypto");
const { isCronAuthorized } = await import("./cronAuth");

describe("isCronAuthorized", () => {
  it("accepts the secret as a bearer token", () => {
    expect(isCronAuthorized("Bearer s3cret", "s3cret")).toBe(true);
  });

  it("rejects a missing or wrong header", () => {
    expect(isCronAuthorized(null, "s3cret")).toBe(false);
    expect(isCronAuthorized("Bearer wrong", "s3cret")).toBe(false);
    expect(isCronAuthorized("s3cret", "s3cret")).toBe(false);
  });

  it("stays closed when no secret is configured", () => {
    expect(isCronAuthorized("Bearer undefined", undefined)).toBe(false);
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized(null, undefined)).toBe(false);
  });

  it("compares in constant time, whatever the header's length", () => {
    vi.mocked(timingSafeEqual).mockClear();
    expect(isCronAuthorized("Bearer s3cre", "s3cret")).toBe(false);
    expect(isCronAuthorized(`Bearer ${"x".repeat(500)}`, "s3cret")).toBe(false);
    expect(timingSafeEqual).toHaveBeenCalledTimes(2);
  });
});
