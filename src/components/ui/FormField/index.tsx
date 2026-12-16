import type { ReactNode } from "react";
import FieldError from "@/components/ui/FieldError";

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
