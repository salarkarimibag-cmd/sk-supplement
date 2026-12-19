// A request from an admin list (delete, approve, change status) whose only
// answer that matters is whether it worked, and if not, why.

/** A failed action on one row of an admin list, shown in that row. */
export interface RowError {
  id: string;
  message: string;
}

/** Shown when the request never got an answer (offline, server down). */
export const REQUEST_FAILED_MESSAGE = "خطایی رخ داد. دوباره تلاش کنید.";

/**
 * Sends the request and returns null when it worked, or the Persian message
 * to show when it didn't: the server's own `message`, else `fallbackMessage`.
 * It never throws, so a dropped connection or a non-JSON error page still
 * ends in a message instead of a button that silently does nothing.
 */
export async function adminRequest(
  url: string,
  init: RequestInit,
  fallbackMessage: string
): Promise<string | null> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    return REQUEST_FAILED_MESSAGE;
  }
  if (response.ok) return null;

  // An error page from a proxy or a crash may not be JSON at all.
  const data: unknown = await response.json().catch(() => null);
  if (
    data &&
    typeof data === "object" &&
    "message" in data &&
    typeof data.message === "string" &&
    data.message
  ) {
    return data.message;
  }
  return fallbackMessage;
}
