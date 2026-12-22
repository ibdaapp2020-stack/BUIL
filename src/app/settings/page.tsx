"use client";

import { SettingsScreen } from "@/features/settings/screens/settings-screen";
import { RequireAuth } from "@/layouts/require-auth";
import { useI18n } from "@/hooks/use-i18n";

export default function SettingsPage() {
  const { t } = useI18n();
  return (
    <RequireAuth crumbs={[{ label: t("settings") }]}>
      <SettingsScreen />
    </RequireAuth>
  );
}
