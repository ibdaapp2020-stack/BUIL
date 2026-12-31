"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { Spinner } from "@/components/shared/chrome";
import { routes, type ProjectTab } from "@/config/routes";
import { isWorkTrade } from "@/lib/trades/work-trades";
import { ProjectShellScreen } from "@/features/projects/screens/project-shell-screen";
import { useI18n } from "@/hooks/use-i18n";
import { RequireAuth } from "@/layouts/require-auth";

export function ProjectRoute({ tab, trade }: { tab: ProjectTab; trade?: string }) {
  return (
    <Suspense fallback={<Spinner />}>
      <ProjectRouteInner tab={tab} trade={trade} />
    </Suspense>
  );
}

function ProjectRouteInner({ tab, trade }: { tab: ProjectTab; trade?: string }) {
  const params = useParams<{ id: string; trade?: string }>();
  const { t } = useI18n();
  const activeTrade = trade ?? params.trade;
  if (!params.id) return null;
  return (
    <RequireAuth
      crumbs={[
        { href: routes.projects, label: t("projects") },
        { href: routes.project(params.id), label: t("project") },
        { label: isWorkTrade(activeTrade) ? t("worksTab") : tabLabel(tab, t) },
      ]}
    >
      <ProjectShellScreen projectId={params.id} tab={tab} trade={activeTrade} />
    </RequireAuth>
  );
}

function tabLabel(
  tab: ProjectTab,
  t: (key: "worksTab" | "plansSection" | "rooms" | "model3d" | "elements" | "boq" | "engineeringTab" | "reports") => string,
) {
  if (tab === "plans") return t("plansSection");
  if (tab === "rooms") return t("rooms");
  if (tab === "model") return t("model3d");
  if (tab === "elements") return t("elements");
  if (tab === "boq") return t("boq");
  if (tab === "engineering") return t("engineeringTab");
  if (tab === "reports") return t("reports");
  return t("worksTab");
}
