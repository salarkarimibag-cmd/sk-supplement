// The error under a form field, and the attributes that tie the field to it.
// aria-invalid tells screen readers the field is wrong; aria-describedby
// points at this message, so it is read out together with the field.

/** The id of a field's error message, for aria-describedby. */
export function fieldErrorId(fieldId: string): string {
  return `${fieldId}-error`;
}

/** Spread onto an input: marks it invalid and links it to its message while it has an error. */
export function fieldErrorProps(fieldId: string, error: string | undefined) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? fieldErrorId(fieldId) : undefined,
  };
}

/**
 * The message under a field; renders nothing while the field is valid.
 * `onDark` is for forms on an always-dark background (the footer), where
 * the light-theme red would be hard to read.
 */
export default function FieldError({
  fieldId,
  error,
  onDark = false,
}: {
  fieldId: string;
  error?: string;
  onDark?: boolean;
}) {
  if (!error) return null;

  const color = onDark ? "text-red-400" : "text-red-600 dark:text-red-400";
  return (
    <p id={fieldErrorId(fieldId)} className={`mt-1 text-start text-xs ${color}`}>
      {error}
    </p>
  );
}
