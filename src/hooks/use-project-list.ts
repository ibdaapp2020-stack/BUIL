"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { useDialogStore } from "@/store/dialog-store";
import { toast } from "@/store/toast-store";
import type { Project, SortDir } from "@/types/domain";

export function useProjectList() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const prompt = useDialogStore((state) => state.prompt);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"title" | "createdAt" | "updatedAt">("createdAt");
  const [dir, setDir] = useState<SortDir>("desc");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setError(null);
    try {
      setProjects(await getRepository().listProjects({ search, sort, dir }));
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

  async function createProject() {
    try {
      const data = await getRepository().createProject({ title: t("newProject"), language: locale });
      toast.success(t("newProject"));
      router.push(routes.project(data.project.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  async function rename(project: Project) {
    const next = await prompt({
      title: t("renameProject"),
      label: t("projectName"),
      initialValue: project.title,
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
      icon: "✏️",
    });
    if (!next || next === project.title) return;
    try {
      await getRepository().updateProject(project.id, { title: next });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  return {
    t,
    locale,
    router,
    projects,
    loading,
    error,
    search,
    setSearch,
    sort,
    setSort,
    dir,
    setDir,
    load,
    createProject,
    rename,
  };
}
