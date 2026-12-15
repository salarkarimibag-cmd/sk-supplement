/**
 * The error a form gets back from the server ("wrong password", "out of
 * stock"), shown above its submit button; renders nothing without one.
 *
 * role="alert" makes screen readers announce it as soon as it appears:
 * without it, someone who can't see the page submits and hears nothing.
 * It's announced when it's added to the page, so forms clear the error
 * (setServerError(null)) before each new attempt, and the same message
 * coming back is read out again.
 */
export default function FormError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}
