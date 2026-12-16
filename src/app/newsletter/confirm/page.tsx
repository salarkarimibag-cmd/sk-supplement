import type { Metadata } from "next";
import Link from "next/link";
import ConfirmSubscriptionButton from "@/components/newsletter/ConfirmSubscriptionButton";
import { connectToDatabase } from "@/lib/db";
import { hashConfirmToken, isConfirmTokenFormat } from "@/lib/newsletter";
import { SubscriberModel } from "@/models/Subscriber";

export const metadata: Metadata = {
  title: "تأیید عضویت در خبرنامه",
  robots: { index: false, follow: false },
  // The token is in this page's URL; don't send it to other sites in the
  // Referer header if the visitor follows a link from here.
  referrer: "no-referrer",
};

async function isUsableToken(token: string): Promise<boolean> {
  await connectToDatabase();
  const exists = await SubscriberModel.exists({
    confirmTokenHash: hashConfirmToken(token),
    confirmExpiresAt: { $gt: new Date() },
  });
  return exists !== null;
}

// Where the newsletter's emailed link leads. Opening it changes nothing; the
// button does (see ConfirmSubscriptionButton).
export default async function NewsletterConfirmPage(props: PageProps<"/newsletter/confirm">) {
  const { token } = await props.searchParams;
  const usable = isConfirmTokenFormat(token) && (await isUsableToken(token));

  return (
    <div className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-2xl font-bold">تأیید عضویت در خبرنامه</h1>

      {usable ? (
        <>
          <p className="mt-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            با تأیید، از تخفیف‌ها و محصولات جدید SK Supplement باخبر می‌شوید.
          </p>
          <ConfirmSubscriptionButton token={token} />
        </>
      ) : (
        <div className="mt-8">
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            این لینک نامعتبر است، قبلاً استفاده شده یا منقضی شده است. لینک‌های تأیید خبرنامه
            هفت روز معتبرند. اگر هنوز می‌خواهید عضو شوید، ایمیلتان را دوباره در فرم خبرنامه‌ی
            پایین صفحه وارد کنید.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded bg-sky-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-sky-500"
          >
            بازگشت به صفحه اصلی
          </Link>
        </div>
      )}
    </div>
  );
}
