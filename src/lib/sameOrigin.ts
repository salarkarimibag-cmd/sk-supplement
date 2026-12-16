// A cross-site request forgery (CSRF) check for the API routes, run by
// src/proxy.ts. Next checks the Origin of Server Actions by itself, but not
// of route handlers. The session cookie's SameSite=Lax and the JSON bodies
// already stop most forged requests; this is the second line of defence,
// the same comparison Next makes for Server Actions.

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Whether a request may change something on behalf of the visitor: a safe
 * method (GET, HEAD, OPTIONS), or one sent from a page of this same site.
 *
 * Browsers send Origin with every POST, PATCH and DELETE, cross-site or not,
 * so a forged request always carries the other site's origin (or "null",
 * from a sandboxed frame or a data: URL). Its host must match the host the
 * request was sent to: X-Forwarded-Host where a proxy sets it, else Host,
 * which on a preview deployment is the preview's own address. A request
 * without Origin comes from outside a browser (curl, a script), which can't
 * carry the visitor's cookies anyway; Sec-Fetch-Site still catches an older
 * browser that leaves Origin out.
 */
export function isSameOriginRequest(method: string, headers: Headers): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;

  const origin = headers.get("origin");
  if (origin === null) {
    const fetchSite = headers.get("sec-fetch-site");
    return fetchSite === null || fetchSite === "same-origin" || fetchSite === "none";
  }

  const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0]?.trim();
  if (!host) return false;

  try {
    return new URL(origin).host === host;
  } catch {
    // "null" and anything else that isn't a URL.
    return false;
  }
}
