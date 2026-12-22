"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { loadProjectSummary } from "@/hooks/use-project-summaries";
import { getRepository } from "@/repositories";
import { useDialogStore } from "@/store/dialog-store";
import { toast } from "@/store/toast-store";
import type { Project, ProjectSummary, SortDir } from "@/types/domain";

export function useProjectList() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const prompt = useDialogStore((state) => state.prompt);
  const [projects, setProjects] = useState<Project[]>([]);
  const [summaries, setSummaries] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [sort, setSort] = useState<"title" | "createdAt" | "updatedAt">("updatedAt");
  const [dir, setDir] = useState<SortDir>("desc");
  const [filter, setFilter] = useState<"all" | "withPlans" | "withoutPlans">("all");
  const [view, setView] = useState<"cards" | "table">("cards");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setError(null);
    try {
      const rows = await getRepository().listProjects({ search, sort, dir });
      setProjects(rows);
      setSummaries(await Promise.all(rows.map((project) => loadProjectSummary(project))));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [dir, search, sort]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const visible = useMemo(() => {
    if (filter === "withPlans") return summaries.filter((item) => item.planCount > 0);
    if (filter === "withoutPlans") return summaries.filter((item) => item.planCount === 0);
    return summaries;
  }, [filter, summaries]);

  const totals = useMemo(
    () => ({
      projects: summaries.length,
      plans: summaries.reduce((sum, item) => sum + item.planCount, 0),
      rooms: summaries.reduce((sum, item) => sum + item.roomCount, 0),
      boq: summaries.filter((item) => item.hasBoq).length,
    }),
    [summaries],
  );

  async function createProject() {
    const title = await prompt({
      title: t("newProject"),
      label: t("projectName"),
      initialValue: t("newProject"),
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
    });
    if (!title) return;
    const address = await prompt({
      title: t("projectAddress"),
      label: t("projectAddress"),
      initialValue: "",
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
    });
    try {
      const data = await getRepository().createProject({
        title,
        language: locale,
        address: address || undefined,
      });
      toast.success(t("newProject"));
      router.push(routes.project(data.project.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  async function edit(project: Project) {
    const title = await prompt({
      title: t("editProject"),
      label: t("projectName"),
      initialValue: project.title,
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
    });
    if (!title) return;
    const address = await prompt({
      title: t("projectAddress"),
      label: t("projectAddress"),
      initialValue: project.address ?? "",
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
    });
    try {
      await getRepository().updateProject(project.id, { title, address: address ?? "" });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  async function rename(project: Project) {
    await edit(project);
  }

  return {
    t,
    locale,
    router,
    projects,
    summaries: visible,
    totals,
    loading,
    error,
    search,
    setSearch,
    sort,
    setSort,
    dir,
    setDir,
    filter,
    setFilter,
    view,
    setView,
    load,
    createProject,
    rename,
    edit,
  };
}
