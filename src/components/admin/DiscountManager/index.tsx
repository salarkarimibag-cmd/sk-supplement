"use client";

import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { fieldErrorProps } from "@/components/ui/FieldError";
import FormField, { checkboxClass, compactInputClass, fieldHintId } from "@/components/ui/FormField";
import FormError from "@/components/ui/FormError";
import { useConfirm } from "@/hooks/useConfirm";
import { adminRequest, type RowError } from "@/lib/adminRequest";
import { discountFormSchema } from "@/lib/discounts";

interface DiscountCodeItem {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  active: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
  minSubtotal: number | null;
  firstOrderOnly: boolean;
}

// What the fields hold (numbers as text, "" for no expiry), and what
// discountFormSchema turns it into for the API.
type FormState = z.input<typeof discountFormSchema>;
type DiscountPayload = z.output<typeof discountFormSchema>;

const emptyForm: FormState = {
  code: "",
  type: "percent",
  value: "",
  active: true,
  expiresAt: "",
  maxUses: "",
  minSubtotal: "",
  firstOrderOnly: false,
};

// Shown under a field, so its label stays one line and lines up with the others.
const FIELD_HINTS: Partial<Record<keyof FormState, string>> = {
  expiresAt: "کد تا پایان همین روز معتبر است.",
};

export default function DiscountManager({ initialCodes }: { initialCodes: DiscountCodeItem[] }) {
  const formId = useId();
  const [codes, setCodes] = useState(initialCodes);
  const { confirm, confirmDialog } = useConfirm();
  // Why the last action on a row failed, shown in that row.
  const [rowError, setRowError] = useState<RowError | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  // An error from the server (e.g. a duplicate code); field errors come from the schema.
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormState, unknown, DiscountPayload>({
    resolver: zodResolver(discountFormSchema),
    defaultValues: emptyForm,
  });
  // The value field's label depends on the type.
  const type = useWatch({ control, name: "type" });

  // A field's id, its react-hook-form binding, and (while it has an error)
  // aria-invalid plus a link to the message under it, and to its hint.
  function fieldProps(name: keyof FormState) {
    const fieldId = `${formId}-${name}`;
    const hintId = FIELD_HINTS[name] ? fieldHintId(fieldId) : undefined;
    return {
      id: fieldId,
      ...register(name),
      ...fieldErrorProps(fieldId, errors[name]?.message, hintId),
    };
  }

  /** What FormField needs for a field: the input's id, its label, its hint and its error. */
  function fieldFrame(name: keyof FormState, label: string) {
    return { id: `${formId}-${name}`, label, hint: FIELD_HINTS[name], error: errors[name]?.message };
  }

  function startEdit(item: DiscountCodeItem) {
    setEditingId(item.id);
    // reset() fills the form with the code and clears old error messages.
    reset({
      code: item.code,
      type: item.type,
      value: String(item.value),
      active: item.active,
      expiresAt: item.expiresAt ? item.expiresAt.slice(0, 10) : "",
      maxUses: item.maxUses ? String(item.maxUses) : "",
      minSubtotal: item.minSubtotal ? String(item.minSubtotal) : "",
      firstOrderOnly: item.firstOrderOnly,
    });
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    reset(emptyForm);
    setError(null);
  }

  // Runs only when the form passed discountFormSchema, which checks the
  // server's own rules (e.g. a percent must be 1–99); `payload` is already
  // what the API takes.
  async function onSubmit(payload: DiscountPayload) {
    setError(null);

    try {
      const response = await fetch(
        editingId ? `/api/admin/discounts/${editingId}` : "/api/admin/discounts",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        setError(data.message ?? "عملیات ناموفق بود.");
        return;
      }

      const saved: DiscountCodeItem = {
        id: editingId ?? data._id,
        code: data.code,
        type: data.type,
        value: data.value,
        active: data.active,
        expiresAt: data.expiresAt ?? null,
        maxUses: data.maxUses ?? null,
        usedCount: data.usedCount ?? 0,
        minSubtotal: data.minSubtotal ?? null,
        firstOrderOnly: data.firstOrderOnly ?? false,
      };

      setCodes((current) =>
        editingId
          ? current.map((item) => (item.id === editingId ? saved : item))
          : [saved, ...current]
      );
      cancelEdit();
    } catch {
      setError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  async function handleDelete(item: DiscountCodeItem) {
    if (!(await confirm({ title: "حذف کد تخفیف", message: `کد «${item.code}» حذف شود؟` }))) return;

    setRowError(null);
    const failure = await adminRequest(
      `/api/admin/discounts/${item.id}`,
      { method: "DELETE" },
      "حذف ناموفق بود."
    );
    if (failure) {
      setRowError({ id: item.id, message: failure });
      return;
    }

    setCodes((current) => current.filter((code) => code.id !== item.id));
    if (editingId === item.id) cancelEdit();
  }

  return (
    <div className="mt-8">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid grid-cols-2 gap-3 rounded border border-zinc-200 p-4 dark:border-zinc-800 sm:grid-cols-5"
      >
        <FormField {...fieldFrame("code", "کد")} className="col-span-2">
          <input
            type="text"
            placeholder="مثلاً WELCOME10"
            {...fieldProps("code")}
            className={compactInputClass}
          />
        </FormField>
        <FormField {...fieldFrame("type", "نوع")}>
          <select {...fieldProps("type")} className={compactInputClass}>
            <option value="percent">درصدی</option>
            <option value="fixed">مبلغ ثابت</option>
          </select>
        </FormField>
        {/* The label follows the type, so it always says what to enter. */}
        <FormField {...fieldFrame("value", type === "percent" ? "درصد (۱ تا ۹۹)" : "مبلغ (تومان)")}>
          <input type="text" inputMode="numeric" {...fieldProps("value")} className={compactInputClass} />
        </FormField>
        <FormField {...fieldFrame("expiresAt", "تاریخ انقضا (اختیاری)")}>
          <input type="date" {...fieldProps("expiresAt")} className={compactInputClass} />
        </FormField>

        <FormField {...fieldFrame("maxUses", "حداکثر استفاده (خالی = نامحدود)")} className="col-span-2">
          <input type="text" inputMode="numeric" {...fieldProps("maxUses")} className={compactInputClass} />
        </FormField>

        <FormField
          {...fieldFrame("minSubtotal", "حداقل مبلغ خرید، تومان (خالی = بدون حداقل)")}
          className="col-span-2"
        >
          <input
            type="text"
            inputMode="numeric"
            {...fieldProps("minSubtotal")}
            className={compactInputClass}
          />
        </FormField>

        <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
          <input type="checkbox" {...register("active")} className={checkboxClass} />
          فعال
        </label>

        <label className="col-span-2 flex items-center gap-2 text-sm sm:col-span-3">
          <input type="checkbox" {...register("firstOrderOnly")} className={checkboxClass} />
          فقط برای اولین خرید (با همان ایمیل یا موبایل قبلاً خرید نکرده باشد)
        </label>

        <div className="col-span-2 flex gap-2 sm:justify-end">
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="cursor-pointer rounded border border-zinc-300 px-4 py-2 text-sm font-semibold dark:border-zinc-700"
            >
              لغو
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="cursor-pointer rounded bg-sky-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {editingId ? "ذخیره تغییرات" : "ساخت کد جدید"}
          </button>
        </div>

        {error && (
          <p role="alert" className="col-span-2 text-sm text-red-600 sm:col-span-5 dark:text-red-400">
            {error}
          </p>
        )}
      </form>

      <div className="scrollbar-thin-subtle mt-6 overflow-x-auto">
        {/* text-right, not text-start: start is the default, so th cells would center and dir="ltr" cells would go left. */}
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
              <th className="py-2 font-medium">کد</th>
              <th className="py-2 font-medium">نوع</th>
              <th className="py-2 font-medium">مقدار</th>
              <th className="py-2 font-medium">وضعیت</th>
              <th className="py-2 font-medium">انقضا</th>
              <th className="py-2 font-medium">استفاده</th>
              <th className="py-2 font-medium">شرط</th>
              <th className="py-2 font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {codes.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-zinc-500">
                  هیچ کد تخفیفی ثبت نشده است.
                </td>
              </tr>
            )}
            {codes.map((item) => (
              <tr key={item.id} className="border-b border-zinc-100 dark:border-zinc-900">
                <td className="py-2 font-semibold">{item.code}</td>
                <td className="py-2">{item.type === "percent" ? "درصدی" : "مبلغ ثابت"}</td>
                <td className="py-2">
                  {item.type === "percent" ? `${item.value}%` : `${item.value.toLocaleString("fa-IR")} تومان`}
                </td>
                <td className="py-2">
                  {item.active ? (
                    <span className="text-emerald-600">فعال</span>
                  ) : (
                    <span className="text-zinc-400">غیرفعال</span>
                  )}
                </td>
                <td className="py-2">
                  {item.expiresAt ? new Date(item.expiresAt).toLocaleDateString("fa-IR") : "—"}
                </td>
                <td className="py-2 whitespace-nowrap">
                  {item.usedCount.toLocaleString("fa-IR")}
                  {item.maxUses ? ` از ${item.maxUses.toLocaleString("fa-IR")}` : " (نامحدود)"}
                </td>
                <td className="py-2">
                  {[
                    item.firstOrderOnly ? "فقط اولین خرید" : "",
                    item.minSubtotal ? `خرید از ${item.minSubtotal.toLocaleString("fa-IR")} تومان` : "",
                  ]
                    .filter(Boolean)
                    .join("، ") || "—"}
                </td>
                <td className="py-2">
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="cursor-pointer text-sky-600 hover:underline"
                    >
                      ویرایش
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
      </div>
      {confirmDialog}
    </div>
  );
}
