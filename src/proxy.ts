import type { NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/sameOrigin";

// Runs before every API route: a POST, PATCH or DELETE sent from another
// site is refused before it reaches the handler (see src/lib/sameOrigin.ts).
export function proxy(request: NextRequest) {
  if (!isSameOriginRequest(request.method, request.headers)) {
    return Response.json({ message: "درخواست نامعتبر است." }, { status: 403 });
  }
}

export const config = {
  matcher: "/api/:path*",
};
