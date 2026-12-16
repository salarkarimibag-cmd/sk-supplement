import { sendEmail } from "@/lib/email";
import {
  buildEmailFailureAlert,
  emailFailureAlertKey,
  shouldSendAlert,
} from "@/lib/errorAlert";
import { SITE_URL } from "@/lib/site";

// Kept in memory, so each server instance counts on its own: a failing
// database can't stop the alert that reports it. A busy outage may send one
// email per instance, which is still only a handful.
const sentAlerts = new Map<string, number>();

interface AlertContent {
  subject: string;
  html: string;
  text: string;
}

/**
 * Emails ALERT_EMAIL, at most once an hour for each `key` (see
 * shouldSendAlert). Does nothing when ALERT_EMAIL is unset, and never throws:
 * a failed alert is only logged, so it can't break whatever called it.
 */
export async function sendAlert(key: string, content: AlertContent): Promise<void> {
  const to = process.env.ALERT_EMAIL;
  if (!to) return;
  if (!shouldSendAlert(key, Date.now(), sentAlerts)) return;

  try {
    await sendEmail({ to, ...content });
  } catch (sendError) {
    console.error("Could not send the alert:", sendError);
  }
}

/**
 * For an email sent in the background (in after()) that failed: logs it and
 * alerts the site owner, since no one else would ever find out. When Resend
 * itself is down the alert fails too, and the log is all that's left.
 */
export async function reportEmailFailure(
  failure: { emailName: string; orderId?: string },
  error: unknown
): Promise<void> {
  const about = failure.orderId ? ` for order ${failure.orderId}` : "";
  console.error(`Could not send the "${failure.emailName}" email${about}:`, error);

  const details = { ...failure, message: error instanceof Error ? error.message : String(error) };
  await sendAlert(emailFailureAlertKey(details), buildEmailFailureAlert(details, SITE_URL));
}
