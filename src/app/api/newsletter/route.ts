import { after } from "next/server";
import { reportEmailFailure } from "@/lib/alerts";
import { connectToDatabase } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import {
  NEWSLETTER_CONFIRM_TTL_MS,
  buildConfirmUrl,
  buildNewsletterConfirmEmail,
  createConfirmToken,
  shouldSendConfirmation,
} from "@/lib/newsletter";
import { newsletterSchema } from "@/lib/publicForms";
import { getClientIp, getOrSetDeviceId, isRateLimited } from "@/lib/rateLimit";
import { SITE_URL } from "@/lib/site";
import { SubscriberModel } from "@/models/Subscriber";

const RATE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_MAX = 3;

// The same reply for a new, a pending and an already confirmed address, so
// the form doesn't tell anyone who is on the list.
const CHECK_INBOX_MESSAGE =
  "برای تکمیل عضویت، روی لینکی که به ایمیلتان فرستادیم بزنید. اگر قبلاً عضو شده‌اید، کار دیگری لازم نیست.";

export async function POST(request: Request) {
  const parsed = newsletterSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: "ایمیل نامعتبر است." }, { status: 400 });
  }
  const { email } = parsed.data;

  const ip = getClientIp(request);
  const deviceId = await getOrSetDeviceId();

  await connectToDatabase();

  const limited = await isRateLimited(SubscriberModel, {
    ip,
    deviceId,
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX,
  });

  if (limited) {
    return Response.json(
      { message: "تعداد درخواست‌های شما زیاد بوده. لطفاً بعداً دوباره تلاش کنید." },
      { status: 429 }
    );
  }

  // Double opt-in (src/lib/newsletter.ts): the address joins only once the
  // emailed link is used. A confirmed subscriber is left as is; a pending
  // one gets a fresh link, but at most once an hour.
  const existing = await SubscriberModel.findOne({ email }).lean();
  if (shouldSendConfirmation(existing)) {
    const { token, tokenHash } = createConfirmToken();
    // Upsert: two sign-ups with the same address can race past findOne;
    // the unique index on email keeps them to one document.
    await SubscriberModel.findOneAndUpdate(
      { email },
      {
        email,
        ip,
        deviceId,
        confirmTokenHash: tokenHash,
        confirmExpiresAt: new Date(Date.now() + NEWSLETTER_CONFIRM_TTL_MS),
      },
      { upsert: true, setDefaultsOnInsert: true }
    );

    // Sent after the response, so the reply takes as long whether or not an
    // email goes out. The visitor has already been answered, so a failure is
    // reported to the site owner instead.
    after(async () => {
      try {
        await sendEmail({ to: email, ...buildNewsletterConfirmEmail(buildConfirmUrl(SITE_URL, token)) });
      } catch (error) {
        await reportEmailFailure({ emailName: "newsletter_confirm" }, error);
      }
    });
  }

  return Response.json({ message: CHECK_INBOX_MESSAGE });
}
