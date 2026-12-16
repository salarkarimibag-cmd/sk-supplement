"use client";

import { useState } from "react";
import FormError from "@/components/ui/FormError";

/**
 * Confirms a newsletter sign-up when the reader presses it. The emailed link
 * only opens the page: mail scanners open links on their own, so the link
 * itself mustn't confirm anything.
 */
export default function ConfirmSubscriptionButton({ token }: { token: string }) {
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/newsletter/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message ?? "تأیید عضویت ناموفق بود.");
        return;
      }
      setConfirmed(data.message ?? "عضویت شما در خبرنامه تأیید شد.");
    } catch {
      setError("خطایی رخ داد. دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <p role="status" className="mt-8 text-sm font-bold text-emerald-600 dark:text-emerald-500">
        {confirmed}
      </p>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <FormError message={error} />
      <button
        type="button"
        onClick={handleConfirm}
        disabled={submitting}
        className="cursor-pointer rounded bg-sky-600 py-3.5 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "در حال تأیید..." : "تأیید عضویت"}
      </button>
    </div>
  );
}
