"use client";

import { AdminScreen } from "@/features/admin/screens/admin-screen";
import { RequireAuth } from "@/layouts/require-auth";

export default function AdminPage() {
  return (
    <RequireAuth admin>
      <AdminScreen />
    </RequireAuth>
  );
}
