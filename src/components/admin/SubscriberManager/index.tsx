"use client";

import { useState } from "react";
import FormError from "@/components/ui/FormError";
import { useConfirm } from "@/hooks/useConfirm";
import { adminRequest, type RowError } from "@/lib/adminRequest";

interface SubscriberItem {
  id: string;
  email: string;
  ip: string;
  /** Hasn't used the emailed confirmation link yet; gets no newsletter until then. */
  pending: boolean;
  createdAt: string | null;
}

export default function SubscriberManager({
  initialSubscribers,
}: {
  initialSubscribers: SubscriberItem[];
}) {
  const [subscribers, setSubscribers] = useState(initialSubscribers);
  const { confirm, confirmDialog } = useConfirm();
  // Why the last action on a row failed, shown in that row.
  const [rowError, setRowError] = useState<RowError | null>(null);

  async function handleDelete(item: SubscriberItem) {
    if (!(await confirm({ title: "حذف مشترک", message: `مشترک «${item.email}» حذف شود؟` }))) return;

    setRowError(null);
    const failure = await adminRequest(
      `/api/admin/subscribers/${item.id}`,
      { method: "DELETE" },
      "حذف ناموفق بود."
    );
    if (failure) {
      setRowError({ id: item.id, message: failure });
      return;
    }

    setSubscribers((current) => current.filter((subscriber) => subscriber.id !== item.id));
  }

  return (
    <div className="scrollbar-thin-subtle mt-8 overflow-x-auto">
      {/* text-right, not text-start: start is the default, so th cells would center and dir="ltr" cells would go left. */}
      <table className="w-full text-right text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
            <th className="py-2 font-medium">ایمیل</th>
            <th className="py-2 font-medium">وضعیت</th>
            <th className="py-2 font-medium">IP</th>
            <th className="py-2 font-medium">تاریخ عضویت</th>
            <th className="py-2 font-medium">عملیات</th>
          </tr>
        </thead>
        <tbody>
          {subscribers.length === 0 && (
            <tr>
              <td colSpan={5} className="py-6 text-center text-zinc-500">
                هیچ مشترکی ثبت نشده است.
              </td>
            </tr>
          )}
          {subscribers.map((item) => (
            <tr key={item.id} className="border-b border-zinc-100 dark:border-zinc-900">
              <td className="py-2 font-semibold whitespace-nowrap" dir="ltr">
                {item.email}
              </td>
              <td
                className={`py-2 whitespace-nowrap ${item.pending ? "text-amber-600 dark:text-amber-500" : "text-emerald-600 dark:text-emerald-500"}`}
              >
                {item.pending ? "در انتظار تأیید" : "تأییدشده"}
              </td>
              <td className="py-2 whitespace-nowrap text-zinc-500" dir="ltr">
                {item.ip}
              </td>
              <td className="py-2 whitespace-nowrap text-zinc-500">
                {item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR") : "—"}
              </td>
              <td className="py-2">
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  className="cursor-pointer text-red-600 hover:underline"
                >
                  حذف
                </button>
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
