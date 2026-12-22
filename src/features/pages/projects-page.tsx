"use client";

import { ProjectListScreen } from "@/features/projects/screens/project-list-screen";
import { RequireAuth } from "@/layouts/require-auth";
import { useI18n } from "@/hooks/use-i18n";

export function ProjectsPage() {
  const { t } = useI18n();
  return (
    <RequireAuth crumbs={[{ label: t("myProjects") }]}>
      <ProjectListScreen />
    </RequireAuth>
  );
}
