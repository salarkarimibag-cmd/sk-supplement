"use client";

import { useCallback, useState } from "react";
import ConfirmDialog, { type ConfirmDialogProps } from "@/components/ui/ConfirmDialog";

export type ConfirmOptions = Omit<ConfirmDialogProps, "confirmLabel" | "onConfirm" | "onCancel"> & {
  /** Defaults to «حذف», the most common case. */
  confirmLabel?: string;
};

/**
 * An awaitable confirm dialog, used like window.confirm():
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (!(await confirm({ title: "…", message: "…" }))) return;
 *
 * and render `{confirmDialog}` once in the component.
 */
export function useConfirm() {
  const [request, setRequest] = useState<
    (ConfirmOptions & { resolve: (confirmed: boolean) => void }) | null
  >(null);

  // The promise resolves when the user answers; until then the dialog is open.
  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    []
  );

  function answer(confirmed: boolean) {
    request?.resolve(confirmed);
    setRequest(null);
  }

  const confirmDialog = request && (
    <ConfirmDialog
      title={request.title}
      message={request.message}
      confirmLabel={request.confirmLabel ?? "حذف"}
      tone={request.tone}
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
    />
  );

  return { confirm, confirmDialog };
}
