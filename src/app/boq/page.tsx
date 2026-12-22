"use client";

import { BoqIndexPage } from "@/features/pages/boq-index-page";
import { RequireAuth } from "@/layouts/require-auth";
import { useI18n } from "@/hooks/use-i18n";

export default function BoqPage() {
  const { t } = useI18n();
  return (
    <RequireAuth crumbs={[{ label: t("allBoqs") }]}>
      <BoqIndexPage />
    </RequireAuth>
  );
}
