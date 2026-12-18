"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import { refreshSessionUser } from "@/hooks/useSessionUser";
import { fieldErrorProps } from "@/components/ui/FieldError";
import FormError from "@/components/ui/FormError";
import FormField from "@/components/ui/FormField";
import PasswordInput from "@/components/ui/PasswordInput";
import { resetPasswordFormSchema } from "@/lib/validation";

type ResetPasswordInput = z.input<typeof resetPasswordFormSchema>;
type ResetPasswordValues = z.output<typeof resetPasswordFormSchema>;

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const id = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput, unknown, ResetPasswordValues>({
    resolver: zodResolver(resetPasswordFormSchema),
  });

  // A field's id, its react-hook-form binding, and (while it has an error)
  // aria-invalid plus a link to the message under it.
  function fieldProps(name: keyof ResetPasswordInput) {
    const fieldId = `${id}-${name}`;
    return { id: fieldId, ...register(name), ...fieldErrorProps(fieldId, errors[name]?.message) };
  }

  async function onSubmit({ password }: ResetPasswordValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message ?? "تغییر رمز عبور ناموفق بود.");
        return;
      }

      // The header shows who is logged in; it asks again now.
      void refreshSessionUser();
      router.push("/account/profile");
      router.refresh();
    } catch {
      setServerError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 flex flex-col gap-4">
      <FormField id={`${id}-password`} label="رمز عبور جدید" error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" {...fieldProps("password")} />
      </FormField>

      <FormField
        id={`${id}-confirmPassword`}
        label="تکرار رمز عبور جدید"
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
        {isSubmitting ? "در حال ذخیره..." : "ذخیره رمز عبور جدید"}
      </button>
    </form>
  );
}
