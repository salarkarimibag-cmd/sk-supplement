"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FieldError, { fieldErrorProps } from "@/components/ui/FieldError";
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

      router.push(redirectTo);
      router.refresh();
    } catch {
      setServerError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 flex flex-col gap-4">
        <div>
          <input
            type="text"
            placeholder="نام و نام خانوادگی"
            autoComplete="name"
            {...fieldProps("fullName")}
            className={inputClass}
          />
          <FieldError fieldId={`${id}-fullName`} error={errors.fullName?.message} />
        </div>

        <div>
          <input
            type="email"
            placeholder="ایمیل"
            autoComplete="email"
            {...fieldProps("email")}
            className={inputClass}
          />
          <FieldError fieldId={`${id}-email`} error={errors.email?.message} />
        </div>

        <div>
          <input
            type="tel"
            placeholder="شماره موبایل"
            autoComplete="tel"
            {...fieldProps("phone")}
            className={inputClass}
          />
          <FieldError fieldId={`${id}-phone`} error={errors.phone?.message} />
        </div>

        <div>
          <PasswordInput
            placeholder="رمز عبور (حداقل ۸ کاراکتر)"
            autoComplete="new-password"
            {...fieldProps("password")}
          />
          <FieldError fieldId={`${id}-password`} error={errors.password?.message} />
        </div>

        <div>
          <PasswordInput
            placeholder="تکرار رمز عبور"
            autoComplete="new-password"
            {...fieldProps("confirmPassword")}
          />
          <FieldError fieldId={`${id}-confirmPassword`} error={errors.confirmPassword?.message} />
        </div>

        {serverError && <p className="text-sm text-red-600">{serverError}</p>}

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
