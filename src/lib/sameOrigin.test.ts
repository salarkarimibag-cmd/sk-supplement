import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "./sameOrigin";

const site = "sksupplement.shop";

function headers(values: Record<string, string>) {
  return new Headers({ host: site, ...values });
}

describe("isSameOriginRequest", () => {
  it("lets safe methods through from anywhere", () => {
    for (const method of ["GET", "HEAD", "OPTIONS", "get"]) {
      expect(isSameOriginRequest(method, headers({ origin: "https://evil.example" }))).toBe(true);
    }
  });

  it("accepts a POST, PATCH or DELETE from the site itself", () => {
    for (const method of ["POST", "PATCH", "DELETE"]) {
      expect(isSameOriginRequest(method, headers({ origin: `https://${site}` }))).toBe(true);
    }
  });

  it("refuses one from another site, a subdomain, another port or a null origin", () => {
    for (const origin of [
      "https://evil.example",
      `https://${site}.evil.example`,
      `https://shop.${site}`,
      `https://${site}:8443`,
      "null",
    ]) {
      expect(isSameOriginRequest("POST", headers({ origin }))).toBe(false);
    }
  });

  it("compares with X-Forwarded-Host when a proxy sets it", () => {
    const preview = "sk-supplement-git-branch.vercel.app";
    const forwarded = headers({ "x-forwarded-host": preview, origin: `https://${preview}` });
    expect(isSameOriginRequest("POST", forwarded)).toBe(true);
    const forged = headers({ "x-forwarded-host": preview, origin: `https://${site}` });
    expect(isSameOriginRequest("POST", forged)).toBe(false);
  });

  it("matches a local dev server, port included", () => {
    const local = new Headers({ host: "localhost:3000", origin: "http://localhost:3000" });
    expect(isSameOriginRequest("POST", local)).toBe(true);
  });

  it("without Origin, trusts only a same-origin or missing Sec-Fetch-Site", () => {
    expect(isSameOriginRequest("POST", headers({}))).toBe(true);
    expect(isSameOriginRequest("POST", headers({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isSameOriginRequest("POST", headers({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(isSameOriginRequest("POST", headers({ "sec-fetch-site": "same-site" }))).toBe(false);
  });

  it("refuses a request with Origin but no host to compare with", () => {
    expect(isSameOriginRequest("POST", new Headers({ origin: `https://${site}` }))).toBe(false);
  });
});
