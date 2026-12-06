"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import FieldError, { fieldErrorProps } from "@/components/ui/FieldError";
import {
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_NAME_MAX_LENGTH,
  contactMessageSchema,
} from "@/lib/publicForms";
import { EMAIL_MAX_LENGTH } from "@/lib/validation";

const inputClass =
  "w-full rounded border border-zinc-300 px-4 py-3 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500";

type ContactInput = z.input<typeof contactMessageSchema>;
type ContactValues = z.output<typeof contactMessageSchema>;

export default function ContactForm() {
  const id = useId();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput, unknown, ContactValues>({
    resolver: zodResolver(contactMessageSchema),
  });

  // A field's id, its react-hook-form binding, and (while it has an error)
  // aria-invalid plus a link to the message under it.
  function fieldProps(name: keyof ContactInput) {
    const fieldId = `${id}-${name}`;
    return { id: fieldId, ...register(name), ...fieldErrorProps(fieldId, errors[name]?.message) };
  }

  async function onSubmit(values: ContactValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message ?? "ارسال پیام ناموفق بود.");
        return;
      }

      setSuccessMessage(data.message ?? "پیام شما با موفقیت ارسال شد.");
    } catch {
      setServerError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  if (successMessage) {
    return (
      <p
        role="status"
        className="mt-6 flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-500"
      >
        {successMessage}
        <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" />
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 flex flex-col gap-4">
      <div>
        <input
          type="text"
          placeholder="نام و نام خانوادگی"
          autoComplete="name"
          maxLength={CONTACT_NAME_MAX_LENGTH}
          {...fieldProps("name")}
          className={inputClass}
        />
        <FieldError fieldId={`${id}-name`} error={errors.name?.message} />
      </div>

      <div>
        <input
          type="email"
          placeholder="ایمیل"
          autoComplete="email"
          maxLength={EMAIL_MAX_LENGTH}
          {...fieldProps("email")}
          className={inputClass}
        />
        <FieldError fieldId={`${id}-email`} error={errors.email?.message} />
      </div>

      <div>
        <textarea
          placeholder="پیام شما"
          rows={5}
          maxLength={CONTACT_MESSAGE_MAX_LENGTH}
          {...fieldProps("message")}
          className={inputClass}
        />
        <FieldError fieldId={`${id}-message`} error={errors.message?.message} />
      </div>

      {serverError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="cursor-pointer rounded bg-sky-600 py-3 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "در حال ارسال..." : "ارسال پیام"}
      </button>
    </form>
  );
}
