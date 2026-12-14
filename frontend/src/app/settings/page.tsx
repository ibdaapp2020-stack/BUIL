"use client";

import { SettingsScreen } from "@/features/settings/screens/settings-screen";
import { RequireAuth } from "@/layouts/require-auth";

export default function SettingsPage() {
  return (
    <RequireAuth>
      <SettingsScreen />
    </RequireAuth>
  );
}
