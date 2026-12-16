import { connectToDatabase } from "@/lib/db";
import { hashConfirmToken, newsletterConfirmSchema } from "@/lib/newsletter";
import { SubscriberModel } from "@/models/Subscriber";

// Confirms a newsletter sign-up with the token from its emailed link. A POST
// from the confirmation page's button, not the link itself: mail scanners
// open links on their own, and would otherwise confirm on the reader's behalf.
export async function POST(request: Request) {
  const parsed = newsletterConfirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: "این لینک نامعتبر است." }, { status: 400 });
  }

  await connectToDatabase();

  const now = new Date();
  // One conditional update: the link works once, and only before it expires.
  const subscriber = await SubscriberModel.findOneAndUpdate(
    { confirmTokenHash: hashConfirmToken(parsed.data.token), confirmExpiresAt: { $gt: now } },
    { $set: { confirmedAt: now }, $unset: { confirmTokenHash: "", confirmExpiresAt: "" } }
  );

  if (!subscriber) {
    return Response.json(
      { message: "این لینک نامعتبر است، قبلاً استفاده شده یا منقضی شده است." },
      { status: 400 }
    );
  }

  return Response.json({ message: "عضویت شما در خبرنامه تأیید شد." });
}
