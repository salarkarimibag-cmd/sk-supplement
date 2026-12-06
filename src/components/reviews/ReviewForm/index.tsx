"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Star, ThumbsUp } from "lucide-react";
import FieldError, { fieldErrorProps } from "@/components/ui/FieldError";
import {
  REVIEW_COMMENT_MAX_LENGTH,
  REVIEW_NAME_MAX_LENGTH,
  reviewFormSchema,
} from "@/lib/publicForms";

const inputClass =
  "w-full rounded border border-zinc-300 px-4 py-3 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500";

type ReviewInput = z.input<typeof reviewFormSchema>;
type ReviewValues = z.output<typeof reviewFormSchema>;

/** Reviews the store, or the product with `productId` when one is given. */
export default function ReviewForm({ productId }: { productId?: string }) {
  const commentLabel = productId ? "نظر شما درباره این محصول" : "نظر شما درباره ما";
  // The stars always hold a value (5 to start), so the rating stays plain
  // state; react-hook-form checks the two text fields.
  const [rating, setRating] = useState(5);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReviewInput, unknown, ReviewValues>({ resolver: zodResolver(reviewFormSchema) });

  async function onSubmit({ name, comment }: ReviewValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, name, rating, comment }),
      });
      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message ?? "ثبت نظر ناموفق بود.");
        return;
      }

      setSuccessMessage(data.message ?? "نظر شما با موفقیت ثبت شد.");
    } catch {
      setServerError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  if (successMessage) {
    return (
      <p
        role="status"
        aria-live="polite"
        className="mx-auto mt-6 flex max-w-xl items-center justify-center gap-2 text-center text-sm font-bold text-emerald-600 dark:text-emerald-500"
      >
        {successMessage}
        <ThumbsUp className="h-5 w-5 shrink-0" />
      </p>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="mx-auto mt-6 flex max-w-xl flex-col gap-4"
    >
      <div>
        <label htmlFor="review-name" className="sr-only">
          نام شما
        </label>
        <input
          id="review-name"
          type="text"
          placeholder="نام شما"
          maxLength={REVIEW_NAME_MAX_LENGTH}
          {...register("name")}
          {...fieldErrorProps("review-name", errors.name?.message)}
          className={inputClass}
        />
        <FieldError fieldId="review-name" error={errors.name?.message} />
      </div>

      <div
        role="radiogroup"
        aria-label="امتیاز شما"
        className="flex items-center justify-center gap-1 text-sky-500"
      >
        {Array.from({ length: 5 }, (_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={value === rating}
              aria-label={`امتیاز ${value} از ۵`}
              onClick={() => setRating(value)}
              className="cursor-pointer"
            >
              <Star
                className="h-6 w-6"
                fill={value <= rating ? "currentColor" : "none"}
              />
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor="review-comment" className="sr-only">
          {commentLabel}
        </label>
        <textarea
          id="review-comment"
          placeholder={commentLabel}
          rows={4}
          maxLength={REVIEW_COMMENT_MAX_LENGTH}
          {...register("comment")}
          {...fieldErrorProps("review-comment", errors.comment?.message)}
          className={inputClass}
        />
        <FieldError fieldId="review-comment" error={errors.comment?.message} />
      </div>

      {serverError && (
        <p role="alert" className="text-center text-sm text-red-600 dark:text-red-400">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="cursor-pointer rounded bg-sky-600 py-3 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "در حال ارسال..." : "ثبت نظر"}
      </button>
    </form>
  );
}
