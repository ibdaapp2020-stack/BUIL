"use client";

import { Pencil, RefreshCw, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { AppHeader, EmptyState, ErrorState, ForwardChevron, Spinner } from "@/components/shared/chrome";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/services";
import { useDialogStore } from "@/store/dialog-store";
import { toast } from "@/store/toast-store";
import type { Project, SortDir } from "@/types/domain";

export function ProjectListScreen() {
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

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
      <AppHeader
        compact
        trailing={
          <div className="flex">
            <IconButton label={t("tryAgain")} onClick={() => void load()}>
              <RefreshCw size={18} />
            </IconButton>
            <IconButton label={t("settings")} onClick={() => router.push(routes.settings)}>
              <Settings size={18} />
            </IconButton>
          </div>
        }
      />
      <div className="flex flex-col gap-2 px-4 pt-3 sm:flex-row">
        <input
          className="field"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("projects")}
          aria-label={t("projects")}
        />
        <select className="field sm:w-40" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sort">
          <option value="createdAt">{locale === "he" ? "תאריך" : "Date"}</option>
          <option value="title">{t("projectName")}</option>
          <option value="updatedAt">{locale === "he" ? "עודכן" : "Updated"}</option>
        </select>
        <select className="field sm:w-32" value={dir} onChange={(event) => setDir(event.target.value as SortDir)} aria-label="Direction">
          <option value="desc">{locale === "he" ? "יורד" : "Desc"}</option>
          <option value="asc">{locale === "he" ? "עולה" : "Asc"}</option>
        </select>
      </div>
      <div className="flex-1">
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorState message={error} action={<Button onClick={() => void load()}>{t("tryAgain")}</Button>} />
        ) : projects.length === 0 ? (
          <EmptyState
            icon="📁"
            title={t("noProjectsYet")}
            hint={search ? undefined : t("createFirstProjectHint")}
            action={<Button onClick={() => void createProject()}>{t("createFirstProject")}</Button>}
          />
        ) : (
          <ul className="space-y-2.5 p-4">
            {projects.map((project) => (
              <li key={project.id}>
                <div className="flex items-center gap-3 rounded-2xl border border-kam-border bg-kam-card p-4">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-start" onClick={() => router.push(routes.project(project.id))}>
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-kam-accent/15 text-xl">📂</span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{project.title}</span>
                      {project.address && <span className="block truncate text-xs text-kam-muted">{project.address}</span>}
                    </span>
                  </button>
                  <button type="button" aria-label={t("renameProject")} onClick={() => void rename(project)} className="text-kam-muted">
                    <Pencil size={18} />
                  </button>
                  <ForwardChevron />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={() => void createProject()}
        className="fixed bottom-5 end-5 rounded-2xl bg-kam-accent px-4 py-3 text-sm font-bold text-white shadow-lg"
      >
        + {t("newProject")}
      </button>
    </div>
  );
}

function IconButton({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid h-9 w-9 place-items-center rounded-xl text-kam-secondary hover:bg-white/5">
      {children}
    </button>
  );
}
