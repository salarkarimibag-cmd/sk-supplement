"use client";

import { useState } from "react";
import Link from "next/link";
import FormError from "@/components/ui/FormError";
import { useConfirm } from "@/hooks/useConfirm";
import { adminRequest, type RowError } from "@/lib/adminRequest";

interface ReviewItem {
  id: string;
  /** null for a review of the store itself. */
  product: { id: string; name: string } | null;
  name: string;
  verifiedPurchase: boolean;
  rating: number;
  comment: string;
  approved: boolean;
  ip: string;
  createdAt: string | null;
}

export default function ReviewManager({ initialReviews }: { initialReviews: ReviewItem[] }) {
  const [reviews, setReviews] = useState(initialReviews);
  const { confirm, confirmDialog } = useConfirm();
  // Why the last action on a row failed, shown in that row.
  const [rowError, setRowError] = useState<RowError | null>(null);

  async function toggleApproved(item: ReviewItem) {
    setRowError(null);
    const failure = await adminRequest(
      `/api/admin/reviews/${item.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved: !item.approved }),
      },
      "عملیات ناموفق بود."
    );
    if (failure) {
      setRowError({ id: item.id, message: failure });
      return;
    }

    setReviews((current) =>
      current.map((review) =>
        review.id === item.id ? { ...review, approved: !review.approved } : review
      )
    );
  }

  async function handleDelete(item: ReviewItem) {
    if (!(await confirm({ title: "حذف نظر", message: `نظر «${item.name}» حذف شود؟` }))) return;

    setRowError(null);
    const failure = await adminRequest(
      `/api/admin/reviews/${item.id}`,
      { method: "DELETE" },
      "حذف ناموفق بود."
    );
    if (failure) {
      setRowError({ id: item.id, message: failure });
      return;
    }

    setReviews((current) => current.filter((review) => review.id !== item.id));
  }

  return (
    <div className="scrollbar-thin-subtle mt-8 overflow-x-auto">
      {/* text-right, not text-start: start is the default, so th cells would center and dir="ltr" cells would go left. */}
      <table className="w-full text-right text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
            <th className="py-2 font-medium">نام</th>
            <th className="py-2 font-medium">درباره</th>
            <th className="py-2 font-medium">امتیاز</th>
            <th className="py-2 font-medium">متن نظر</th>
            <th className="py-2 font-medium">IP</th>
            <th className="py-2 font-medium">وضعیت</th>
            <th className="py-2 font-medium">عملیات</th>
          </tr>
        </thead>
        <tbody>
          {reviews.length === 0 && (
            <tr>
              <td colSpan={7} className="py-6 text-center text-zinc-500">
                هیچ نظری ثبت نشده است.
              </td>
            </tr>
          )}
          {reviews.map((item) => (
            <tr key={item.id} className="border-b border-zinc-100 align-top dark:border-zinc-900">
              <td className="py-2 font-semibold whitespace-nowrap">
                {item.name}
                {item.verifiedPurchase && (
                  <span className="block text-xs font-normal text-emerald-600">خریدار</span>
                )}
              </td>
              <td className="py-2">
                {item.product ? (
                  <Link
                    href={`/products/${item.product.id}`}
                    target="_blank"
                    className="text-sky-600 hover:underline"
                  >
                    {item.product.name}
                  </Link>
                ) : (
                  <span className="text-zinc-500">فروشگاه</span>
                )}
              </td>
              <td className="py-2 whitespace-nowrap">{"★".repeat(item.rating)}</td>
              <td className="max-w-xs py-2">{item.comment}</td>
              <td className="py-2 whitespace-nowrap text-zinc-500" dir="ltr">
                {item.ip}
              </td>
              <td className="py-2">
                {item.approved ? (
                  <span className="text-emerald-600">تاییدشده</span>
                ) : (
                  <span className="text-amber-600">در انتظار تایید</span>
                )}
              </td>
              <td className="py-2">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => toggleApproved(item)}
                    className="cursor-pointer text-sky-600 hover:underline"
                  >
                    {item.approved ? "لغو تایید" : "تایید"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="cursor-pointer text-red-600 hover:underline"
                  >
                    حذف
                  </button>
                </div>
                {rowError?.id === item.id && <FormError message={rowError.message} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {confirmDialog}
    </div>
  );
}
