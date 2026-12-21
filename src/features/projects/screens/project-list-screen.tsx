"use client";

import { RefreshCw, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader, EmptyState, ErrorState, Spinner } from "@/components/shared/chrome";
import { ProjectCard } from "@/components/projects/project-card";
import { routes } from "@/config/routes";
import { useProjectList } from "@/hooks/use-project-list";
import type { SortDir } from "@/types/domain";

export function ProjectListScreen() {
  const list = useProjectList();

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col">
      <AppHeader
        compact
        trailing={
          <div className="flex">
            <IconButton label={list.t("tryAgain")} onClick={() => void list.load()}>
              <RefreshCw size={18} />
            </IconButton>
            <IconButton label={list.t("settings")} onClick={() => list.router.push(routes.settings)}>
              <Settings size={18} />
            </IconButton>
          </div>
        }
      />
      <div className="flex flex-col gap-2 px-4 pt-3 sm:flex-row">
        <input
          className="field"
          value={list.search}
          onChange={(event) => list.setSearch(event.target.value)}
          placeholder={list.t("projects")}
          aria-label={list.t("projects")}
        />
        <select
          className="field sm:w-40"
          value={list.sort}
          onChange={(event) => list.setSort(event.target.value as typeof list.sort)}
          aria-label="Sort"
        >
          <option value="createdAt">{list.locale === "he" ? "תאריך" : "Date"}</option>
          <option value="title">{list.t("projectName")}</option>
          <option value="updatedAt">{list.locale === "he" ? "עודכן" : "Updated"}</option>
        </select>
        <select
          className="field sm:w-32"
          value={list.dir}
          onChange={(event) => list.setDir(event.target.value as SortDir)}
          aria-label="Direction"
        >
          <option value="desc">{list.locale === "he" ? "יורד" : "Desc"}</option>
          <option value="asc">{list.locale === "he" ? "עולה" : "Asc"}</option>
        </select>
      </div>
      <div className="flex-1">
        {list.loading ? (
          <Spinner />
        ) : list.error ? (
          <ErrorState message={list.error} action={<Button onClick={() => void list.load()}>{list.t("tryAgain")}</Button>} />
        ) : list.projects.length === 0 ? (
          <EmptyState
            icon="📁"
            title={list.t("noProjectsYet")}
            hint={list.search ? undefined : list.t("createFirstProjectHint")}
            action={<Button onClick={() => void list.createProject()}>{list.t("createFirstProject")}</Button>}
          />
        ) : (
          <ul className="space-y-2.5 p-4">
            {list.projects.map((project) => (
              <li key={project.id}>
                <ProjectCard
                  project={project}
                  renameLabel={list.t("renameProject")}
                  onOpen={() => list.router.push(routes.project(project.id))}
                  onRename={() => void list.rename(project)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={() => void list.createProject()}
        className="fixed bottom-5 end-5 rounded-2xl bg-kam-accent px-4 py-3 text-sm font-bold text-white shadow-lg"
      >
        + {list.t("newProject")}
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
