"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MockNotice } from "@/components/shared/chrome";
import { useI18n } from "@/hooks/use-i18n";
import { repositoryMode } from "@/repositories";
import type { BoqResponse, FileJobState, Plan, Room } from "@/types/domain";
import { AiTab } from "@/features/projects/screens/ai-tab";

export function OverviewTab({
  plans,
  rooms,
  boq,
  jobs,
  calcRunning,
  pipelineError,
  onRunCalc,
  onRetryUpload,
  onRetryJob,
  onOpenPlans,
}: {
  plans: Plan[];
  rooms: Room[];
  boq: BoqResponse | null;
  jobs: FileJobState[];
  calcRunning: boolean;
  pipelineError: string | null;
  onRunCalc: () => void;
  onRetryUpload: () => void;
  onRetryJob: (job: FileJobState) => void;
  onOpenPlans: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      {repositoryMode() !== "live" && <MockNotice />}
      <p className="text-sm text-muted">{t("workspaceHint")}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-muted">{t("plansCountShort")}</p>
          <p className="text-2xl font-bold">{plans.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted">{t("roomsCountShort")}</p>
          <p className="text-2xl font-bold">{rooms.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted">{t("boq")}</p>
          <p className="text-2xl font-bold">{boq?.boq.length ?? 0}</p>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("tabAi")}</CardTitle>
        </CardHeader>
        <CardContent>
          <AiTab
            jobs={jobs}
            planCount={plans.length}
            calcRunning={calcRunning}
            pipelineError={pipelineError}
            onRunCalc={onRunCalc}
            onRetryUpload={onRetryUpload}
            onRetryJob={onRetryJob}
          />
        </CardContent>
      </Card>
      <Button variant="outline" onClick={onOpenPlans}>{t("uploadPlan")}</Button>
    </div>
  );
}
