"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState, Spinner } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { routes, type ProjectTab } from "@/config/routes";
import { BoqTab } from "@/features/projects/screens/boq-tab";
import { ExportTab } from "@/features/projects/screens/export-tab";
import { OverviewTab } from "@/features/projects/screens/overview-tab";
import { PlanTab } from "@/features/projects/screens/plan-tab";
import { PlanViewer } from "@/features/projects/screens/plan-viewer";
import { RoomsTab } from "@/features/projects/screens/rooms-tab";
import { useProjectWorkspace } from "@/features/projects/use-project-workspace";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";

const TABS: { id: ProjectTab; label: "overview" | "plansSection" | "rooms" | "elements" | "boq" | "reports" }[] = [
  { id: "overview", label: "overview" },
  { id: "plans", label: "plansSection" },
  { id: "rooms", label: "rooms" },
  { id: "elements", label: "elements" },
  { id: "boq", label: "boq" },
  { id: "reports", label: "reports" },
];

export function ProjectShellScreen({ projectId, tab }: { projectId: string; tab: ProjectTab }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const workspace = useProjectWorkspace(projectId, 0);

  if (workspace.loading && !workspace.project) return <Spinner />;
  if (workspace.error && !workspace.project) {
    return (
      <ErrorState
        message={workspace.error}
        action={<Button onClick={() => void workspace.load()}>{t("tryAgain")}</Button>}
      />
    );
  }

  async function exportPdf() {
    try {
      const file = await getRepository().downloadExport(projectId, "pdf", locale);
      const blob = new Blob([Uint8Array.from(file.bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(t("exportSaved", { filename: file.filename }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{workspace.project?.title}</h1>
          <p className="text-sm text-muted">{workspace.project?.address || t("noAddress")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void workspace.promptEditProject()}>{t("editProject")}</Button>
          <Button variant="outline" onClick={() => void workspace.renameProject()}>{t("renameProject")}</Button>
          <Button variant="danger" onClick={() => void workspace.deleteProject()}>{t("deleteProject")}</Button>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={routes.project(projectId, item.id)}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === item.id ? "border-primary text-primary" : "border-transparent text-muted"}`}
          >
            {t(item.label)}
          </Link>
        ))}
      </div>
      {tab === "overview" && (
        <OverviewTab
          plans={workspace.plans}
          rooms={workspace.rooms}
          boq={workspace.boq}
          jobs={workspace.jobs}
          calcRunning={workspace.calcRunning}
          pipelineError={workspace.pipelineError}
          onRunCalc={() => void workspace.runCalc()}
          onRetryUpload={() => router.push(routes.project(projectId, "plans"))}
          onRetryJob={(job) => void workspace.retryJob(job)}
          onOpenPlans={() => router.push(routes.project(projectId, "plans"))}
        />
      )}
      {tab === "plans" && (
        <PlanTab
          projectId={projectId}
          planId={workspace.planId}
          plans={workspace.plans}
          files={workspace.files}
          loading={workspace.loading}
          uploading={workspace.uploading}
          jobs={workspace.jobs}
          onUpload={(files) => void workspace.uploadList(files)}
          onRetryJob={(job) => void workspace.retryJob(job)}
          onSelectPlan={(id) => void workspace.selectPlan(id)}
        />
      )}
      {tab === "rooms" && (
        <RoomsTab
          rooms={workspace.rooms}
          elements={workspace.elements}
          calcRunning={workspace.calcRunning}
          onSaveRoom={(id, input) => void workspace.saveRoom(id, input)}
          onRecalculate={() => void workspace.runCalc()}
        />
      )}
      {tab === "elements" && workspace.planId && <PlanViewer projectId={projectId} planId={workspace.planId} />}
      {tab === "elements" && !workspace.planId && <p className="text-sm text-muted">{t("noElementsYet")}</p>}
      {tab === "boq" && (
        <BoqTab
          response={workspace.boq}
          rooms={workspace.rooms}
          loading={workspace.boqLoading}
          calcRunning={workspace.calcRunning}
          onRefresh={() => void workspace.loadBoq()}
          onRecalculate={() => void workspace.runCalc()}
          onExportPdf={() => void exportPdf()}
          projectId={projectId}
        />
      )}
      {tab === "reports" && <ExportTab projectId={projectId} boq={workspace.boq?.boq ?? []} />}
    </div>
  );
}
