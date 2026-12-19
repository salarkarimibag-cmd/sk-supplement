"use client";

import { useRouter } from "next/navigation";
import { useConfirm } from "@/hooks/useConfirm";
import { refreshSessionUser } from "@/hooks/useSessionUser";

/**
 * Signs out of this browser, or with `allDevices` of every browser the user
 * is logged in on (after a confirmation, since the other devices will have
 * to log in again).
 */
export default function LogoutButton({ allDevices = false }: { allDevices?: boolean }) {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();

  async function handleLogout() {
    if (
      allDevices &&
      !(await confirm({
        title: "خروج از همه‌ی دستگاه‌ها",
        message: "از حساب خود در همه‌ی دستگاه‌ها، از جمله همین دستگاه، خارج می‌شوید. ادامه می‌دهید؟",
        confirmLabel: "خروج",
      }))
    ) {
      return;
    }
    await fetch(allDevices ? "/api/auth/logout-all" : "/api/auth/logout", { method: "POST" });
    // The header shows who is logged in; it asks again now.
    void refreshSessionUser();
    router.push("/account/login");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={handleLogout}
        className="cursor-pointer rounded border border-zinc-300 px-6 py-2.5 text-sm font-semibold dark:border-zinc-700"
      >
        {allDevices ? "خروج از همه‌ی دستگاه‌ها" : "خروج از حساب"}
      </button>
      {confirmDialog}
    </>
  );
}
