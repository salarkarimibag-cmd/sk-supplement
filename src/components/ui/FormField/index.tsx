import type { ReactNode } from "react";
import FieldError from "@/components/ui/FieldError";

/**
 * A visible label above its input, and the error under it. A placeholder
 * alone isn't a label: it disappears as soon as the visitor starts typing,
 * and not every screen reader announces it.
 *
 * `id` must be the input's id, so clicking the label focuses the input and
 * screen readers read the label with it. The input itself still needs
 * fieldErrorProps(id, error), which links it to the message shown here.
 */
export default function FormField({
  id,
  label,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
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
      <FieldError fieldId={id} error={error} />
    </div>
  );
}
