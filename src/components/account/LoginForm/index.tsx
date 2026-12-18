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
import { loginFormSchema } from "@/lib/validation";

type LoginInput = z.input<typeof loginFormSchema>;
type LoginValues = z.output<typeof loginFormSchema>;

export default function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const id = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, LoginValues>({ resolver: zodResolver(loginFormSchema) });

  // A field's id, its react-hook-form binding, and (while it has an error)
  // aria-invalid plus a link to the message under it.
  function fieldProps(name: keyof LoginInput) {
    const fieldId = `${id}-${name}`;
    return { id: fieldId, ...register(name), ...fieldErrorProps(fieldId, errors[name]?.message) };
  }

  async function onSubmit(values: LoginValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message ?? "ورود ناموفق بود.");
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
        <FormField id={`${id}-email`} label="ایمیل" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            {...fieldProps("email")}
            className="w-full rounded border border-zinc-300 px-4 py-3 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500"
          />
        </FormField>

        <div>
          <FormField id={`${id}-password`} label="رمز عبور" error={errors.password?.message}>
            <PasswordInput autoComplete="current-password" {...fieldProps("password")} />
          </FormField>
          <Link
            href="/account/forgot-password"
            className="mt-2 inline-block text-xs text-sky-600 hover:underline"
          >
            رمز عبور را فراموش کرده‌اید؟
          </Link>
        </div>

        <FormError message={serverError} />

        <button
          type="submit"
          disabled={isSubmitting}
          className="cursor-pointer rounded bg-sky-600 py-3.5 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "در حال ورود..." : "ورود"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        حساب کاربری ندارید؟{" "}
        <Link
          href={`/account/register?next=${encodeURIComponent(redirectTo)}`}
          className="text-sky-600 hover:underline">
          ثبت‌نام کنید
        </Link>
      </p>
    </>
  );
}
