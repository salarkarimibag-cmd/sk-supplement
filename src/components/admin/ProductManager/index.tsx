"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import FieldError, { fieldErrorProps } from "@/components/ui/FieldError";
import { formatNutritionFacts, type NutritionFact } from "@/lib/productDetails";
import { productFormSchema } from "@/lib/productInput";

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  categorySlug: string;
  imageUrl: string;
  brand: string;
  stock: number;
  flavor: string;
  size: string;
  groupSlug: string;
  servingSize: string;
  nutritionFacts: NutritionFact[];
  usage: string;
  warnings: string;
  manufacturerClaims: string;
  packProductIds: string[];
}

interface CategoryOption {
  slug: string;
  title: string;
}

// What the fields hold (all text; nutrition facts one "label: amount" per
// line, pack contents "on1, on2"), and what productFormSchema turns it into
// for the API.
type FormState = z.input<typeof productFormSchema>;
type ProductPayload = z.output<typeof productFormSchema>;

function emptyForm(defaultCategorySlug: string): FormState {
  return {
    id: "",
    name: "",
    slug: "",
    description: "",
    price: "",
    categorySlug: defaultCategorySlug,
    imageUrl: "",
    brand: "",
    stock: "",
    flavor: "",
    size: "",
    groupSlug: "",
    servingSize: "",
    nutritionFacts: "",
    usage: "",
    warnings: "",
    manufacturerClaims: "",
    packProductIds: "",
  };
}

const inputClass =
  "w-full rounded border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500";

export default function ProductManager({
  initialProducts,
  categoryOptions,
}: {
  initialProducts: ProductItem[];
  categoryOptions: CategoryOption[];
}) {
  const defaultCategorySlug = categoryOptions[0]?.slug ?? "";
  const formId = useId();
  const [products, setProducts] = useState(initialProducts);
  const [editingId, setEditingId] = useState<string | null>(null);
  // An error from the server (e.g. a duplicate slug); field errors come from the schema.
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormState, unknown, ProductPayload>({
    resolver: zodResolver(productFormSchema),
    defaultValues: emptyForm(defaultCategorySlug),
  });

  // A field's id, its react-hook-form binding, and (while it has an error)
  // aria-invalid plus a link to the message under it.
  function fieldProps(name: keyof FormState) {
    const fieldId = `${formId}-${name}`;
    return { id: fieldId, ...register(name), ...fieldErrorProps(fieldId, errors[name]?.message) };
  }

  /** The message under a field. */
  function errorFor(name: keyof FormState) {
    return <FieldError fieldId={`${formId}-${name}`} error={errors[name]?.message} />;
  }

  function startEdit(item: ProductItem) {
    setEditingId(item.id);
    // reset() fills the form with the product and clears old error messages.
    reset({
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      price: String(item.price),
      categorySlug: item.categorySlug,
      imageUrl: item.imageUrl,
      brand: item.brand,
      stock: String(item.stock),
      flavor: item.flavor,
      size: item.size,
      groupSlug: item.groupSlug,
      servingSize: item.servingSize,
      nutritionFacts: formatNutritionFacts(item.nutritionFacts),
      usage: item.usage,
      warnings: item.warnings,
      manufacturerClaims: item.manufacturerClaims,
      packProductIds: item.packProductIds.join(", "),
    });
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    reset(emptyForm(defaultCategorySlug));
    setError(null);
  }

  // Runs only when every field passed productFormSchema; `payload` is
  // already trimmed and converted (numbers, nutrition facts, pack ids).
  async function onSubmit(payload: ProductPayload) {
    setError(null);

    try {
      const response = await fetch(
        editingId ? `/api/admin/products/${editingId}` : "/api/admin/products",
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

      const saved: ProductItem = {
        id: data.id,
        name: data.name,
        slug: data.slug,
        description: data.description,
        price: data.price,
        categorySlug: data.categorySlug,
        imageUrl: data.imageUrl,
        brand: data.brand ?? "",
        stock: data.stock,
        flavor: data.flavor ?? "",
        size: data.size ?? "",
        groupSlug: data.groupSlug ?? "",
        servingSize: data.servingSize ?? "",
        nutritionFacts: data.nutritionFacts ?? [],
        usage: data.usage ?? "",
        warnings: data.warnings ?? "",
        manufacturerClaims: data.manufacturerClaims ?? "",
        packProductIds: data.packProductIds ?? [],
      };

      setProducts((current) =>
        editingId
          ? current.map((item) => (item.id === editingId ? saved : item))
          : [saved, ...current]
      );
      cancelEdit();
    } catch {
      setError("خطایی رخ داد. دوباره تلاش کنید.");
    }
  }

  async function handleDelete(item: ProductItem) {
    if (!confirm(`محصول «${item.name}» حذف شود؟`)) return;

    const response = await fetch(`/api/admin/products/${item.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json();
      alert(data.message ?? "حذف ناموفق بود.");
      return;
    }

    setProducts((current) => current.filter((product) => product.id !== item.id));
    if (editingId === item.id) cancelEdit();
  }

  return (
    <div className="mt-8">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid grid-cols-2 gap-3 rounded border border-zinc-200 p-4 dark:border-zinc-800 sm:grid-cols-4"
      >
        <div>
          <input
            type="text"
            placeholder="شناسه (مثلاً p5)"
            // Read-only, not disabled, while editing: the id can't change,
            // and a disabled field would be left out of the form's values.
            readOnly={!!editingId}
            {...fieldProps("id")}
            className={`${inputClass} read-only:cursor-not-allowed read-only:opacity-60`}
          />
          {errorFor("id")}
        </div>
        <div>
          <input type="text" placeholder="نام محصول" {...fieldProps("name")} className={inputClass} />
          {errorFor("name")}
        </div>
        <div>
          <input
            type="text"
            placeholder="اسلاگ (whey-protein-isolate)"
            {...fieldProps("slug")}
            className={inputClass}
          />
          {errorFor("slug")}
        </div>
        <div>
          <select {...fieldProps("categorySlug")} className={inputClass}>
            {categoryOptions.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.title}
              </option>
            ))}
          </select>
          {errorFor("categorySlug")}
        </div>

        <div>
          <input
            type="text"
            inputMode="numeric"
            placeholder="قیمت (تومان)"
            {...fieldProps("price")}
            className={inputClass}
          />
          {errorFor("price")}
        </div>
        <div>
          <input
            type="text"
            inputMode="numeric"
            placeholder="موجودی"
            {...fieldProps("stock")}
            className={inputClass}
          />
          {errorFor("stock")}
        </div>
        <div>
          <input
            type="text"
            placeholder="طعم (اختیاری)"
            {...fieldProps("flavor")}
            className={inputClass}
          />
          {errorFor("flavor")}
        </div>
        <div>
          <input
            type="text"
            placeholder="سایز (اختیاری)"
            {...fieldProps("size")}
            className={inputClass}
          />
          {errorFor("size")}
        </div>

        <div className="col-span-2 sm:col-span-1">
          <input
            type="text"
            placeholder="برند (اختیاری)"
            {...fieldProps("brand")}
            className={inputClass}
          />
          {errorFor("brand")}
        </div>
        <div className="col-span-2 sm:col-span-3">
          <input
            type="text"
            placeholder="مسیر تصویر (/images/product.webp)"
            {...fieldProps("imageUrl")}
            className={inputClass}
          />
          {errorFor("imageUrl")}
        </div>
        <div className="col-span-2 sm:col-span-4">
          <input
            type="text"
            dir="ltr"
            placeholder="گروه طعم/سایز (اختیاری، مثلاً whey-isolate)"
            title="محصولاتی که گروه یکسان دارند، طعم‌ها و سایزهای یک محصول حساب می‌شوند."
            {...fieldProps("groupSlug")}
            className={`text-end placeholder:text-end ${inputClass}`}
          />
          {errorFor("groupSlug")}
        </div>
        <div className="col-span-2 sm:col-span-4">
          <input
            type="text"
            dir="ltr"
            placeholder="محتویات پک ترکیبی (اختیاری، شناسه‌ی محصولات، مثلاً on1, on2)"
            title="فقط برای پک‌ها: محصولات داخل پک، با ویرگول جدا شده. فروش پک از موجودی این محصولات کم می‌کند و با تمام شدن هر کدام پک ناموجود می‌شود. موجودی خود پک فقط سقف تعداد فروش آن است."
            {...fieldProps("packProductIds")}
            className={`text-end placeholder:text-end ${inputClass}`}
          />
          {errorFor("packProductIds")}
        </div>

        <div className="col-span-2 sm:col-span-4">
          <textarea
            placeholder="توضیحات"
            rows={4}
            {...fieldProps("description")}
            className={inputClass}
          />
          {errorFor("description")}
        </div>

        <fieldset className="col-span-2 grid grid-cols-1 gap-3 sm:col-span-4 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-semibold text-zinc-500">
            ارزش غذایی و روش مصرف (اختیاری)
          </legend>
          <div className="sm:col-span-2">
            <input
              type="text"
              placeholder="هر وعده (مثلاً ۱ اسکوپ، ۳۳ گرم)"
              {...fieldProps("servingSize")}
              className={inputClass}
            />
            {errorFor("servingSize")}
          </div>
          <div>
            <textarea
              placeholder={"ارزش غذایی، هر خط یک مورد:\nپروتئین: ۲۵ گرم\nکالری: ۱۲۰"}
              rows={6}
              dir="rtl"
              {...fieldProps("nutritionFacts")}
              className={inputClass}
            />
            {errorFor("nutritionFacts")}
          </div>
          <div className="grid gap-3">
            <div>
              <textarea
                placeholder="روش مصرف"
                rows={3}
                {...fieldProps("usage")}
                className={inputClass}
              />
              {errorFor("usage")}
            </div>
            <div>
              <textarea
                placeholder="هشدارها"
                rows={3}
                {...fieldProps("warnings")}
                className={inputClass}
              />
              {errorFor("warnings")}
            </div>
          </div>
          <div className="sm:col-span-2">
            <textarea
              placeholder={"ادعاهای سازنده روی بسته، هر خط یک مورد:\nافزایش قدرت و حجم عضلات"}
              rows={3}
              {...fieldProps("manufacturerClaims")}
              className={inputClass}
            />
            {errorFor("manufacturerClaims")}
          </div>
        </fieldset>

        <div className="col-span-2 flex gap-2 sm:col-span-4 sm:justify-end">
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
            {editingId ? "ذخیره تغییرات" : "ساخت محصول جدید"}
          </button>
        </div>

        {error && (
          <p role="alert" className="col-span-2 text-sm text-red-600 sm:col-span-4 dark:text-red-400">
            {error}
          </p>
        )}
      </form>

      <div className="scrollbar-thin-subtle mt-6 overflow-x-auto">
        {/* text-right, not text-start: start is the default, so th cells would center and dir="ltr" cells would go left. */}
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
              <th className="py-2 font-medium">نام</th>
              <th className="py-2 font-medium">دسته‌بندی</th>
              <th className="py-2 font-medium">قیمت</th>
              <th className="py-2 font-medium">موجودی</th>
              <th className="py-2 font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-zinc-500">
                  هیچ محصولی ثبت نشده است.
                </td>
              </tr>
            )}
            {products.map((item) => (
              <tr key={item.id} className="border-b border-zinc-100 dark:border-zinc-900">
                <td className="py-2 font-semibold">{item.name}</td>
                <td className="py-2">
                  {categoryOptions.find((category) => category.slug === item.categorySlug)
                    ?.title ?? item.categorySlug}
                </td>
                <td className="py-2">{item.price.toLocaleString("fa-IR")} تومان</td>
                <td className="py-2">
                  {item.stock > 0 ? (
                    item.stock.toLocaleString("fa-IR")
                  ) : (
                    <span className="text-red-500">ناموجود</span>
                  )}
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
