"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState, Spinner } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { routes, type ProjectTab } from "@/config/routes";
import { TradeTab } from "@/features/projects/screens/trade-tab";
import { isWorkTrade } from "@/lib/trades/work-trades";
import { BoqTab } from "@/features/projects/screens/boq-tab";
import { EngineeringTab } from "@/features/projects/screens/engineering-tab";
import { ExportTab } from "@/features/projects/screens/export-tab";
import { OverviewTab } from "@/features/projects/screens/overview-tab";
import { PlanTab } from "@/features/projects/screens/plan-tab";
import { PlanViewer } from "@/features/projects/screens/plan-viewer";
import { ModelTab } from "@/features/projects/screens/model-tab";
import { RoomsTab } from "@/features/projects/screens/rooms-tab";
import { useProjectWorkspace } from "@/features/projects/use-project-workspace";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";

const TABS: { id: ProjectTab; label: "worksTab" | "plansSection" | "rooms" | "model3d" | "elements" | "boq" | "engineeringTab" | "reports" }[] = [
  { id: "overview", label: "worksTab" },
  { id: "plans", label: "plansSection" },
  { id: "model", label: "model3d" },
  { id: "rooms", label: "rooms" },
  { id: "elements", label: "elements" },
  { id: "boq", label: "boq" },
  { id: "engineering", label: "engineeringTab" },
  { id: "reports", label: "reports" },
];

export function ProjectShellScreen({ projectId, tab, trade }: { projectId: string; tab: ProjectTab; trade?: string }) {
  const activeTrade = isWorkTrade(trade) ? trade : null;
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
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === item.id && !activeTrade ? "border-primary text-primary" : "border-transparent text-muted"}`}
          >
            {t(item.label)}
          </Link>
        ))}
      </div>
      {activeTrade && (
        <TradeTab
          projectId={projectId}
          trade={activeTrade}
          plans={workspace.plans}
          files={workspace.files}
          rooms={workspace.rooms}
          modelRooms={workspace.modelRooms}
          boq={workspace.boq}
        />
      )}
      {!activeTrade && tab === "overview" && (
        <OverviewTab
          projectId={projectId}
          plans={workspace.plans}
          files={workspace.files}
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
      {!activeTrade && tab === "plans" && (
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
      {!activeTrade && tab === "rooms" && (
        <RoomsTab
          projectId={projectId}
          rooms={workspace.rooms}
          elements={workspace.elements}
          calcRunning={workspace.calcRunning}
          onSaveRoom={(id, input) => void workspace.saveRoom(id, input)}
          onRecalculate={() => void workspace.runCalc()}
        />
      )}
      {!activeTrade && tab === "model" && <ModelTab rooms={workspace.modelRooms} />}
      {!activeTrade && tab === "elements" && workspace.planId && <PlanViewer projectId={projectId} planId={workspace.planId} />}
      {!activeTrade && tab === "elements" && !workspace.planId && <p className="text-sm text-muted">{t("noElementsYet")}</p>}
      {!activeTrade && tab === "engineering" && <EngineeringTab rooms={workspace.rooms} />}
      {!activeTrade && tab === "boq" && (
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
      {!activeTrade && tab === "reports" && <ExportTab projectId={projectId} boq={workspace.boq?.boq ?? []} />}
    </div>
  );
}
