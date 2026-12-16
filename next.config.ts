import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Where the browser may load things from: only this site. If someone ever
// gets HTML into a page (a review, a compromised package), it can't pull in
// a script from elsewhere, embed a plugin, repoint relative links with
// <base>, or send a form to another site. Inline scripts stay allowed
// ('unsafe-inline'): the theme script in layout.tsx and Next's own need it,
// and the strict alternative (a nonce per request) would make every page
// render on each request instead of being served static. See "Without
// Nonces" in Next's content-security-policy guide.
const contentSecurityPolicy = [
  "default-src 'self'",
  // In development React uses eval() to rebuild server error stacks, and
  // Vercel Analytics loads its debug script from its CDN; deployed, it's
  // served from this site (/_vercel/insights).
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nobody may show the site inside an <iframe> on their own page, where
  // invisible buttons could be laid over it to trick shoppers into clicks
  // ("clickjacking").
  "frame-ancestors 'none'",
  // Not on the local http dev server, which has no https to upgrade to.
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Sent with every response. Strict-Transport-Security isn't here because
// Vercel already adds it (max-age of two years) for the custom domain.
const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // frame-ancestors above, for older browsers that don't read it.
  { key: "X-Frame-Options", value: "DENY" },
  // Browsers must trust the declared Content-Type instead of guessing, so a
  // file can't be "sniffed" into running as a script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only the origin we came from, never the full URL with
  // its query string. (The reset-password page sets a stricter policy.)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The shop never uses these, so no script on it (a compromised
  // dependency, say) can ask for them either.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Don't advertise "X-Powered-By: Next.js": it tells attackers which
  // framework (and so which known bugs) to try, and helps nobody else.
  poweredByHeader: false,
  images: {
    // <Image> serves AVIF to browsers that accept it (usually 20–30% smaller
    // than WebP at the same quality) and WebP to the rest; the order matters,
    // the first format the browser accepts wins.
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
