"use client";

import { useState } from "react";
import FormError from "@/components/ui/FormError";
import { useConfirm } from "@/hooks/useConfirm";
import { adminRequest, type RowError } from "@/lib/adminRequest";

interface MessageItem {
  id: string;
  name: string;
  email: string;
  message: string;
  ip: string;
  createdAt: string | null;
}

export default function MessageManager({ initialMessages }: { initialMessages: MessageItem[] }) {
  const [messages, setMessages] = useState(initialMessages);
  const { confirm, confirmDialog } = useConfirm();
  // Why the last action on a row failed, shown in that row.
  const [rowError, setRowError] = useState<RowError | null>(null);

  async function handleDelete(item: MessageItem) {
    if (!(await confirm({ title: "حذف پیام", message: `پیام «${item.name}» حذف شود؟` }))) return;

    setRowError(null);
    const failure = await adminRequest(
      `/api/admin/messages/${item.id}`,
      { method: "DELETE" },
      "حذف ناموفق بود."
    );
    if (failure) {
      setRowError({ id: item.id, message: failure });
      return;
    }

    setMessages((current) => current.filter((message) => message.id !== item.id));
  }

  return (
    <div className="scrollbar-thin-subtle mt-8 overflow-x-auto">
      {/* text-right, not text-start: start is the default, so th cells would center and dir="ltr" cells would go left. */}
      <table className="w-full text-right text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
            <th className="py-2 font-medium">نام</th>
            <th className="py-2 font-medium">ایمیل</th>
            <th className="py-2 font-medium">پیام</th>
            <th className="py-2 font-medium">IP</th>
            <th className="py-2 font-medium">تاریخ</th>
            <th className="py-2 font-medium">عملیات</th>
          </tr>
        </thead>
        <tbody>
          {messages.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-center text-zinc-500">
                هیچ پیامی ثبت نشده است.
              </td>
            </tr>
          )}
          {messages.map((item) => (
            <tr key={item.id} className="border-b border-zinc-100 align-top dark:border-zinc-900">
              <td className="py-2 font-semibold whitespace-nowrap">{item.name}</td>
              <td className="py-2 whitespace-nowrap" dir="ltr">
                {item.email}
              </td>
              <td className="max-w-xs py-2">{item.message}</td>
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
