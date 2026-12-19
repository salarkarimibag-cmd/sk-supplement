"use client";

import { useId, useRef } from "react";
import { useOverlay } from "@/hooks/useOverlay";

export interface ConfirmDialogProps {
  title: string;
  message: string;
  /** The confirm button's text, e.g. «حذف». */
  confirmLabel: string;
  /** "danger" paints the confirm button red, for actions that can't be undone. */
  tone?: "danger" | "default";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * An in-page replacement for window.confirm(). It's mounted only while a
 * question is open (see useConfirm), so it's always "open" while it exists.
 */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const messageId = useId();
  // Escape cancels, Tab stays inside, the page behind doesn't scroll, and
  // focus goes back to the button that opened it. Focus starts on the first
  // button, «انصراف», so a stray Enter never confirms a destructive action.
  useOverlay(true, onCancel, dialogRef);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onCancel} className="absolute inset-0 bg-black/40" />

      <div
        ref={dialogRef}
        // alertdialog: a dialog that interrupts and needs an answer, so screen
        // readers announce it right away, with its title and message.
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="relative w-full max-w-sm rounded-lg bg-white p-5 shadow-2xl dark:bg-zinc-900"
      >
        <h2 id={titleId} className="text-base font-bold">
          {title}
        </h2>
        <p id={messageId} className="mt-2 text-sm leading-7 text-zinc-600 dark:text-zinc-300">
          {message}
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cursor-pointer rounded px-4 py-2 text-sm font-bold text-white transition ${
              tone === "danger" ? "bg-red-600 hover:bg-red-500" : "bg-sky-600 hover:bg-sky-500"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
