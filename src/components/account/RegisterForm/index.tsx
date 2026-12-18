"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import { refreshSessionUser } from "@/hooks/useSessionUser";
import Link from "next/link";
import { fieldErrorProps } from "@/components/ui/FieldError";
import FormError from "@/components/ui/FormError";
import FormField from "@/components/ui/FormField";
import PasswordInput from "@/components/ui/PasswordInput";
import { registerFormSchema } from "@/lib/validation";

const inputClass =
  "w-full rounded border border-zinc-300 px-4 py-3 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500";

// The form holds what was typed (input); onSubmit gets it validated and
// normalized (output), e.g. the mobile number as "09xxxxxxxxx".
type RegisterInput = z.input<typeof registerFormSchema>;
type RegisterValues = z.output<typeof registerFormSchema>;

export default function RegisterForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const id = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput, unknown, RegisterValues>({
    resolver: zodResolver(registerFormSchema),
  });

  // A field's id, its react-hook-form binding, and (while it has an error)
  // aria-invalid plus a link to the message under it.
  function fieldProps(name: keyof RegisterInput) {
    const fieldId = `${id}-${name}`;
    return { id: fieldId, ...register(name), ...fieldErrorProps(fieldId, errors[name]?.message) };
  }

  async function onSubmit(values: RegisterValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          password: values.password,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message ?? "ثبت‌نام ناموفق بود.");
        return;
      }

      // The header shows who is logged in; it asks again now.
      void refreshSessionUser();
      router.push(redirectTo);
      router.refresh();
    } catch {
      setServerError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 flex flex-col gap-4">
        <FormField id={`${id}-fullName`} label="نام و نام خانوادگی" error={errors.fullName?.message}>
          <input type="text" autoComplete="name" {...fieldProps("fullName")} className={inputClass} />
        </FormField>

        <FormField id={`${id}-email`} label="ایمیل" error={errors.email?.message}>
          <input type="email" autoComplete="email" {...fieldProps("email")} className={inputClass} />
        </FormField>

        {/* The placeholder is an example of the format, as at checkout; the label names the field. */}
        <FormField id={`${id}-phone`} label="شماره موبایل" error={errors.phone?.message}>
          <input
            type="tel"
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
            autoComplete="tel"
            {...fieldProps("phone")}
            className={inputClass}
          />
        </FormField>

        <FormField id={`${id}-password`} label="رمز عبور" error={errors.password?.message}>
          <PasswordInput
            placeholder="حداقل ۸ کاراکتر"
            autoComplete="new-password"
            {...fieldProps("password")}
          />
        </FormField>

        <FormField
          id={`${id}-confirmPassword`}
          label="تکرار رمز عبور"
          error={errors.confirmPassword?.message}
        >
          <PasswordInput autoComplete="new-password" {...fieldProps("confirmPassword")} />
        </FormField>

        <FormError message={serverError} />

        <button
          type="submit"
          disabled={isSubmitting}
          className="cursor-pointer rounded bg-sky-600 py-3.5 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "در حال ثبت‌نام..." : "ثبت‌نام"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        حساب کاربری دارید؟{" "}
        <Link
          href={`/account/login?next=${encodeURIComponent(redirectTo)}`}
          className="text-sky-600 hover:underline">
          وارد شوید
        </Link>
      </p>
    </>
  );
}
