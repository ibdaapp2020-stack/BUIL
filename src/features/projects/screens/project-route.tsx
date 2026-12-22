"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { Spinner } from "@/components/shared/chrome";
import { routes, type ProjectTab } from "@/config/routes";
import { ProjectShellScreen } from "@/features/projects/screens/project-shell-screen";
import { useI18n } from "@/hooks/use-i18n";
import { RequireAuth } from "@/layouts/require-auth";

export function ProjectRoute({ tab }: { tab: ProjectTab }) {
  return (
    <Suspense fallback={<Spinner />}>
      <ProjectRouteInner tab={tab} />
    </Suspense>
  );
}

function ProjectRouteInner({ tab }: { tab: ProjectTab }) {
  const params = useParams<{ id: string }>();
  const { t } = useI18n();
  if (!params.id) return null;
  return (
    <RequireAuth
      crumbs={[
        { href: routes.projects, label: t("projects") },
        { href: routes.project(params.id), label: t("project") },
        { label: tabLabel(tab, t) },
      ]}
    >
      <ProjectShellScreen projectId={params.id} tab={tab} />
    </RequireAuth>
  );
}

function tabLabel(tab: ProjectTab, t: (key: "overview" | "plansSection" | "rooms" | "elements" | "boq" | "reports") => string) {
  if (tab === "plans") return t("plansSection");
  if (tab === "rooms") return t("rooms");
  if (tab === "elements") return t("elements");
  if (tab === "boq") return t("boq");
  if (tab === "reports") return t("reports");
  return t("overview");
}
