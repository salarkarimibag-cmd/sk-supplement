"use client";

import { useSyncExternalStore } from "react";
import type { HeaderUser } from "@/components/layout/Header";

// Who is logged in, for the header (pages are prerendered for everyone, so
// the HTML can't carry it). One copy for the whole page, shared by every
// component that asks, and fetched from /api/auth/session:
// - once, when the first of them mounts;
// - again when this tab comes back into view, since another tab or device
//   may have logged in or out meanwhile;
// - and whenever refreshSessionUser() is called: every form that logs in or
//   out calls it before moving on.
let user: HeaderUser | null = null;
let listeners: (() => void)[] = [];
let inFlight: AbortController | null = null;

function notifyListeners() {
  for (const listener of listeners) listener();
}

/** Asks the server who is logged in now and updates every useSessionUser(). */
export async function refreshSessionUser(): Promise<void> {
  // A newer request replaces an older one still waiting.
  inFlight?.abort();
  const controller = new AbortController();
  inFlight = controller;
  try {
    const response = await fetch("/api/auth/session", { signal: controller.signal });
    const data: { user: HeaderUser | null } = response.ok ? await response.json() : { user: null };
    user = data.user;
    notifyListeners();
  } catch {
    // Aborted, or offline: keep showing what we had.
  } finally {
    if (inFlight === controller) inFlight = null;
  }
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible") void refreshSessionUser();
}

function subscribe(listener: () => void) {
  if (listeners.length === 0) {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void refreshSessionUser();
  }
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((current) => current !== listener);
    if (listeners.length === 0) {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
  };
}

function getSnapshot() {
  return user;
}

function getServerSnapshot() {
  return null;
}

/** The logged-in user, or null while logged out and until the first answer arrives. */
export function useSessionUser(): HeaderUser | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
