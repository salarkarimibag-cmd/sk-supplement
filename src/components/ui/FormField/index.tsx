import type { ReactNode } from "react";
import FieldError from "@/components/ui/FieldError";

// The look of every text field, select and textarea, kept here so all forms
// match: blue border on focus, red while aria-invalid (see fieldErrorProps).
// Whole class names, not built from pieces, so Tailwind finds them.

/** A text field, select or textarea in the shop and account forms. */
export const inputClass =
  "w-full rounded border border-zinc-300 px-4 py-3 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500";

/** The same, smaller, for the dense admin forms. */
export const compactInputClass =
  "w-full rounded border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-sky-600 aria-[invalid=true]:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:aria-[invalid=true]:border-red-500";

/** A checkbox or radio button, in the site's blue. */
export const checkboxClass = "h-4 w-4 shrink-0 cursor-pointer accent-sky-600";

/** The id of a field's hint, for aria-describedby. */
export function fieldHintId(fieldId: string): string {
  return `${fieldId}-hint`;
}

/**
 * A visible label above its input, an optional hint and the error under it.
 * A placeholder alone isn't a label: it disappears as soon as the visitor
 * starts typing, and not every screen reader announces it. Likewise a hint
 * belongs on the page, not in a title attribute, which shows only on mouse
 * hover: never on touch screens or to keyboard users.
 *
 * `id` must be the input's id, so clicking the label focuses the input and
 * screen readers read the label with it. The input itself still needs
 * fieldErrorProps(id, error), plus fieldHintId(id) when there is a hint,
 * which links it to the messages shown here.
 */
export default function FormField({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm text-zinc-700 dark:text-zinc-300">
        {label}
      </label>
      {children}
      {hint && (
        <p id={fieldHintId(id)} className="mt-1 text-start text-xs text-zinc-500 dark:text-zinc-400">
          {hint}
        </p>
      )}
      <FieldError fieldId={id} error={error} />
    </div>
  );
}
