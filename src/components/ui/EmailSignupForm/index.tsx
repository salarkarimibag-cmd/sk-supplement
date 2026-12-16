"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { MailCheck } from "lucide-react";
import FieldError, { fieldErrorProps } from "@/components/ui/FieldError";
import { newsletterSchema } from "@/lib/publicForms";
import { EMAIL_MAX_LENGTH } from "@/lib/validation";

interface EmailSignupFormProps {
  className?: string;
}

type NewsletterInput = z.input<typeof newsletterSchema>;
type NewsletterValues = z.output<typeof newsletterSchema>;

export default function EmailSignupForm({ className = "" }: EmailSignupFormProps) {
  // useId, not a fixed id: this form appears twice on the home page (the
  // newsletter section and the footer), and ids must be unique.
  const emailId = `${useId()}-email`;
  // The server's reply: sign-up isn't complete until the emailed link is used,
  // so it tells the visitor to check their inbox.
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewsletterInput, unknown, NewsletterValues>({
    resolver: zodResolver(newsletterSchema),
  });

  async function onSubmit(values: NewsletterValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message ?? "عضویت ناموفق بود. دوباره تلاش کنید.");
        return;
      }

      setSuccessMessage(data.message ?? "لینک تأیید عضویت به ایمیل شما فرستاده شد.");
    } catch {
      setServerError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  if (successMessage) {
    return (
      <p
        role="status"
        className={`flex max-w-md items-center justify-center gap-2 text-center text-sm leading-relaxed font-bold text-emerald-500 ${className}`}
      >
        {successMessage}
        <MailCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
      </p>
    );
  }

  return (
    <div className={`max-w-md ${className}`}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        // The border is on the form, not the input, so it turns red when the input is invalid.
        className="flex w-full items-center rounded-md border border-zinc-500 transition-shadow hover:shadow-[0_0_8px_var(--color-zinc-500)] has-[[aria-invalid=true]]:border-red-400"
      >
        <label htmlFor={emailId} className="sr-only">
          ایمیل
        </label>
        <input
          id={emailId}
          type="email"
          autoComplete="email"
          maxLength={EMAIL_MAX_LENGTH}
          placeholder="ایمیل"
          {...register("email")}
          {...fieldErrorProps(emailId, errors.email?.message)}
          className="flex-1 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-zinc-500"
        />
        <button
          type="submit"
          aria-label="عضویت"
          disabled={isSubmitting}
          className="flex cursor-pointer items-center justify-center px-4 py-3 text-zinc-400 transition-all hover:drop-shadow-[0_0_6px_var(--color-amber-400)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4 -scale-x-100">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M8.537.808a.5.5 0 01.817-.162l4 4a.5.5 0 010 .708l-4 4a.5.5 0 11-.708-.708L11.793 5.5H1a.5.5 0 010-1h10.793L8.646 1.354a.5.5 0 01-.109-.546z"
            />
          </svg>
        </button>
      </form>
      <FieldError fieldId={emailId} error={errors.email?.message} onDark />
      {serverError && (
        <p role="alert" className="mt-2 text-start text-sm text-red-400">
          {serverError}
        </p>
      )}
    </div>
  );
}
