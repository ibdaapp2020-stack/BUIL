"use client";

import { LayoutGrid, Plus, Table2 } from "lucide-react";
import { Suspense } from "react";
import { ProjectCard } from "@/components/projects/project-card";
import { EmptyState, ErrorState, Spinner } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, THead, Td, Th } from "@/components/ui/table";
import { routes } from "@/config/routes";
import { useProjectList } from "@/hooks/use-project-list";
import type { SortDir } from "@/types/domain";

export function ProjectListScreen() {
  return (
    <Suspense fallback={<Spinner />}>
      <ProjectListBody />
    </Suspense>
  );
}

function ProjectListBody() {
  const list = useProjectList();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{list.t("myProjects")}</h1>
          <p className="text-sm text-muted">{list.t("projectsSubtitle")}</p>
        </div>
        <Button onClick={() => void list.createProject()}>
          <Plus size={16} />
          {list.t("newProject")}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label={list.t("summaryProjects")} value={list.totals.projects} />
        <SummaryCard label={list.t("summaryPlans")} value={list.totals.plans} />
        <SummaryCard label={list.t("summaryRooms")} value={list.totals.rooms} />
        <SummaryCard label={list.t("summaryBoq")} value={list.totals.boq} />
      </div>
      <div className="grid gap-2 lg:grid-cols-[1fr_auto_auto_auto_auto]">
        <Input value={list.search} onChange={(event) => list.setSearch(event.target.value)} placeholder={list.t("searchProjects")} aria-label={list.t("searchProjects")} />
        <select className="field" value={list.sort} onChange={(event) => list.setSort(event.target.value as typeof list.sort)} aria-label={list.t("sortBy")}>
          <option value="updatedAt">{list.t("lastUpdated")}</option>
          <option value="createdAt">{list.locale === "he" ? "תאריך יצירה" : "Created"}</option>
          <option value="title">{list.t("projectName")}</option>
        </select>
        <select className="field" value={list.dir} onChange={(event) => list.setDir(event.target.value as SortDir)} aria-label={list.t("sortBy")}>
          <option value="desc">{list.locale === "he" ? "יורד" : "Desc"}</option>
          <option value="asc">{list.locale === "he" ? "עולה" : "Asc"}</option>
        </select>
        <select className="field" value={list.filter} onChange={(event) => list.setFilter(event.target.value as typeof list.filter)} aria-label={list.t("filterProjects")}>
          <option value="all">{list.t("filterAll")}</option>
          <option value="withPlans">{list.t("filterWithPlans")}</option>
          <option value="withoutPlans">{list.t("filterWithoutPlans")}</option>
        </select>
        <div className="flex gap-1">
          <Button variant={list.view === "cards" ? "primary" : "outline"} size="icon" aria-label={list.t("viewCards")} onClick={() => list.setView("cards")}>
            <LayoutGrid size={16} />
          </Button>
          <Button variant={list.view === "table" ? "primary" : "outline"} size="icon" aria-label={list.t("viewTable")} onClick={() => list.setView("table")}>
            <Table2 size={16} />
          </Button>
        </div>
      </div>
      {list.loading ? (
        <Spinner />
      ) : list.error ? (
        <ErrorState message={list.error} action={<Button onClick={() => void list.load()}>{list.t("tryAgain")}</Button>} />
      ) : list.summaries.length === 0 ? (
        <EmptyState
          title={list.totals.projects > 0 ? list.t("noMatchingProjects") : list.t("noProjectsYet")}
          hint={list.totals.projects > 0 ? list.t("noMatchingProjectsHint") : list.t("createFirstProjectHint")}
          action={<Button onClick={() => void list.createProject()}>{list.totals.projects > 0 ? list.t("newProject") : list.t("createFirstProject")}</Button>}
        />
      ) : list.view === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.summaries.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              labels={{
                open: list.t("openProject"),
                edit: list.t("editProject"),
                plans: list.t("plansCountShort"),
                rooms: list.t("roomsCountShort"),
                updated: list.t("lastUpdated"),
                noPreview: list.t("noPreview"),
                noAddress: list.t("noAddress"),
                actions: list.t("actions"),
              }}
              onOpen={() => list.router.push(routes.project(project.id))}
              onEdit={() => void list.edit(project)}
            />
          ))}
        </div>
      ) : (
        <Card>
          <Table>
            <THead>
              <tr>
                <Th>{list.t("projectName")}</Th>
                <Th>{list.t("projectAddress")}</Th>
                <Th>{list.t("plansCountShort")}</Th>
                <Th>{list.t("roomsCountShort")}</Th>
                <Th>{list.t("lastUpdated")}</Th>
                <Th>{list.t("actions")}</Th>
              </tr>
            </THead>
            <tbody>
              {list.summaries.map((project) => (
                <tr key={project.id}>
                  <Td className="font-semibold">{project.title}</Td>
                  <Td>{project.address || list.t("noAddress")}</Td>
                  <Td>{project.planCount}</Td>
                  <Td>{project.roomCount}</Td>
                  <Td>{new Date(project.updatedAt).toLocaleDateString()}</Td>
                  <Td>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => list.router.push(routes.project(project.id))}>{list.t("openProject")}</Button>
                      <Button size="sm" variant="outline" onClick={() => void list.edit(project)}>{list.t("editProject")}</Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </Card>
  );
}
