"use client";

import { PlansIndexPage } from "@/features/pages/plans-index-page";
import { RequireAuth } from "@/layouts/require-auth";
import { useI18n } from "@/hooks/use-i18n";

export default function PlansPage() {
  const { t } = useI18n();
  return (
    <RequireAuth crumbs={[{ label: t("allPlans") }]}>
      <PlansIndexPage />
    </RequireAuth>
  );
}
