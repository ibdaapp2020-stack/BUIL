"use client";

import { AdminScreen } from "@/features/admin/screens/admin-screen";
import { RequireAuth } from "@/layouts/require-auth";
import { useI18n } from "@/hooks/use-i18n";

export default function AdminPage() {
  const { t } = useI18n();
  return (
    <RequireAuth admin crumbs={[{ label: t("admin") }]}>
      <AdminScreen />
    </RequireAuth>
  );
}
