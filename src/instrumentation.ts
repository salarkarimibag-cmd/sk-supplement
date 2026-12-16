import type { Instrumentation } from "next";
import { sendAlert } from "@/lib/alerts";
import { buildErrorAlert, errorAlertKey } from "@/lib/errorAlert";
import { SITE_URL } from "@/lib/site";

// Next.js calls this for every error it catches on the server, in pages and
// in API routes. Errors a route catches itself don't arrive here. sendAlert
// limits each error to one email an hour and never throws.
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (!process.env.ALERT_EMAIL) return;

  const details = {
    message: error instanceof Error ? error.message : String(error),
    digest:
      typeof error === "object" && error !== null && "digest" in error
        ? String(error.digest)
        : undefined,
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
  };
  await sendAlert(errorAlertKey(details), buildErrorAlert(details, SITE_URL));
};
