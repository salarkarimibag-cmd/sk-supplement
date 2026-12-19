import { afterEach, describe, expect, it, vi } from "vitest";
import { REQUEST_FAILED_MESSAGE, adminRequest } from "./adminRequest";

const FALLBACK = "حذف ناموفق بود.";

function stubFetch(result: Response | Error) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      if (result instanceof Error) throw result;
      return result;
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adminRequest", () => {
  it("returns null when the request worked", async () => {
    stubFetch(Response.json({ ok: true }));
    expect(await adminRequest("/api/admin/x", { method: "DELETE" }, FALLBACK)).toBeNull();
  });

  it("passes the url and options on to fetch", async () => {
    stubFetch(new Response(null, { status: 204 }));
    await adminRequest("/api/admin/x", { method: "DELETE" }, FALLBACK);
    expect(fetch).toHaveBeenCalledWith("/api/admin/x", { method: "DELETE" });
  });

  it("returns the server's message when it refused", async () => {
    stubFetch(Response.json({ message: "این کد در سفارش‌ها استفاده شده است." }, { status: 409 }));
    expect(await adminRequest("/api/admin/x", {}, FALLBACK)).toBe(
      "این کد در سفارش‌ها استفاده شده است."
    );
  });

  it("falls back when the error has no usable message", async () => {
    for (const body of [{}, { message: "" }, { message: 42 }, null]) {
      stubFetch(Response.json(body, { status: 500 }));
      expect(await adminRequest("/api/admin/x", {}, FALLBACK)).toBe(FALLBACK);
    }
  });

  it("falls back when the error page isn't JSON", async () => {
    stubFetch(new Response("<html>Bad Gateway</html>", { status: 502 }));
    expect(await adminRequest("/api/admin/x", {}, FALLBACK)).toBe(FALLBACK);
  });

  it("says so when there is no answer at all", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    expect(await adminRequest("/api/admin/x", {}, FALLBACK)).toBe(REQUEST_FAILED_MESSAGE);
  });
});
