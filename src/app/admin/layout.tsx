import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import AdminTabs from "@/components/admin/AdminTabs";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Keeps the panel's heading and tabs from anyone who isn't an admin: they get
  // the same 404 the pages give. This isn't the guard itself: a layout doesn't
  // re-render on navigation and doesn't stop its pages from running, so
  // every admin page still calls requireAdmin() too.
  await requireAdmin();

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="text-2xl font-bold">پنل مدیریت</h1>

      <AdminTabs />

      <div className="mt-8">{children}</div>
    </div>
  );
}
