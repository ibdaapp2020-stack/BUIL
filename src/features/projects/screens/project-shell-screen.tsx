"use client";

import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader, ErrorState, Spinner, TabBar } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { AiTab } from "@/features/projects/screens/ai-tab";
import { BoqTab } from "@/features/projects/screens/boq-tab";
import { ExportTab } from "@/features/projects/screens/export-tab";
import { PlanTab } from "@/features/projects/screens/plan-tab";
import { useProjectWorkspace } from "@/features/projects/use-project-workspace";
import { useI18n } from "@/hooks/use-i18n";

export function ProjectShellScreen({ projectId, initialTab }: { projectId: string; initialTab: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const workspace = useProjectWorkspace(projectId, initialTab);
  const [menu, setMenu] = useState(false);

  if (workspace.loading && !workspace.project) return <Spinner />;
  if (workspace.error && !workspace.project) {
    return (
      <ErrorState
        message={workspace.error}
        action={<Button onClick={() => void workspace.load()}>{t("tryAgain")}</Button>}
      />
    );
  }

  const tabs = [
    { label: t("tabPlan"), icon: "🗺️" },
    { label: t("tabAi"), icon: "🤖" },
    { label: t("tabBoq"), icon: "📋" },
    { label: t("tabExport"), icon: "📤" },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col">
      <AppHeader
        showBack
        onBack={() => router.push(routes.projects)}
        subtitle={workspace.project?.title}
        meta={workspace.project?.address}
        trailing={
          <button
            type="button"
            aria-label={t("actions")}
            className="grid h-9 w-9 place-items-center rounded-xl text-kam-secondary hover:bg-white/5"
            onClick={() => setMenu((open) => !open)}
          >
            <MoreHorizontal size={20} />
          </button>
        }
      />
      {menu && (
        <div className="mx-3 mt-2 rounded-2xl border border-kam-border bg-kam-card p-2">
          <button type="button" className="block w-full rounded-xl px-3 py-2 text-start hover:bg-white/5" onClick={() => { setMenu(false); void workspace.renameProject(); }}>
            {t("renameProject")}
          </button>
          <button type="button" className="block w-full rounded-xl px-3 py-2 text-start text-kam-error hover:bg-white/5" onClick={() => { setMenu(false); void workspace.deleteProject(); }}>
            {t("deleteProject")}
          </button>
        </div>
      )}
      <TabBar tabs={tabs} index={workspace.tab} onChange={workspace.setTab} />
      <div className="flex-1">
        {workspace.tab === 0 && (
          <PlanTab
            projectId={projectId}
            planId={workspace.planId}
            plans={workspace.plans}
            rooms={workspace.rooms}
            loading={workspace.loading}
            uploading={workspace.uploading}
            jobs={workspace.jobs}
            onUpload={(files) => void workspace.uploadList(files)}
            onRenameRoom={(id, name) => void workspace.renameRoom(id, name)}
            onRetryJob={(job) => void workspace.retryJob(job)}
            onSelectPlan={(id) => void workspace.selectPlan(id)}
          />
        )}
        {workspace.tab === 1 && (
          <AiTab
            jobs={workspace.jobs}
            planCount={workspace.plans.length}
            calcRunning={workspace.calcRunning}
            pipelineError={workspace.pipelineError}
            onRunCalc={() => void workspace.runCalc()}
            onRetryUpload={() => document.getElementById("plan-file-input")?.click()}
            onRetryJob={(job) => void workspace.retryJob(job)}
          />
        )}
        {workspace.tab === 2 && (
          <BoqTab response={workspace.boq} loading={workspace.boqLoading} onRefresh={() => void workspace.loadBoq()} projectId={projectId} />
        )}
        {workspace.tab === 3 && <ExportTab projectId={projectId} boq={workspace.boq?.boq ?? []} />}
      </div>
      {workspace.tab === 0 && !workspace.uploading && (
        <button
          type="button"
          onClick={() => document.getElementById("plan-file-input")?.click()}
          className="fixed bottom-5 end-5 rounded-2xl bg-kam-accent px-4 py-3 text-sm font-bold text-white shadow-lg"
        >
          {t("uploadPlan")}
        </button>
      )}
    </div>
  );
}
