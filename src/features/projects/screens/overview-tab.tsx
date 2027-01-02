"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { projectStages, type BuildStage } from "@/lib/plans/buildStages";
import { plansForTrade, tradeBoqLines, type WorkTrade } from "@/lib/trades/work-trades";
import type { BoqResponse, FileJobState, Plan, PlanFile, Room } from "@/types/domain";
import { AiTab } from "@/features/projects/screens/ai-tab";

const STAGE_COPY: Record<
  BuildStage,
  {
    title: "stageSite" | "stageStructure" | "stageMasonry" | "stageOpenings" | "stageFinishes" | "stageComplete";
    hint: "stageSiteHint" | "stageStructureHint" | "stageMasonryHint" | "stageOpeningsHint" | "stageFinishesHint" | "stageCompleteHint";
    trades: WorkTrade[];
  }
> = {
  site: { title: "stageSite", hint: "stageSiteHint", trades: [] },
  structure: { title: "stageStructure", hint: "stageStructureHint", trades: ["concrete", "steel"] },
  masonry: { title: "stageMasonry", hint: "stageMasonryHint", trades: ["blocks"] },
  openings: { title: "stageOpenings", hint: "stageOpeningsHint", trades: ["doors", "aluminum"] },
  finishes: { title: "stageFinishes", hint: "stageFinishesHint", trades: ["gypsum", "paint"] },
  complete: { title: "stageComplete", hint: "stageCompleteHint", trades: [] },
};

export function OverviewTab({
  projectId,
  plans,
  files,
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
  projectId: string;
  plans: Plan[];
  files: PlanFile[];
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
  const lines = boq?.boq ?? [];
  const stageState = projectStages(plans, files, rooms);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-white px-4 py-3">
        <p className="font-semibold">{t("stagesHubTitle")}</p>
        <p className="mt-1 text-sm text-muted">{t("stagesHubHint")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onOpenPlans}>{t("uploadPlan")}</Button>
        <Button variant="outline" asChild>
          <Link href={routes.project(projectId, "model")}>{t("openCombinedModel")}</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={routes.project(projectId, "boq")}>{t("openBoq")}</Link>
        </Button>
      </div>
      <ol className="space-y-3">
        {stageState.stages.map((stage, index) => {
          const copy = STAGE_COPY[stage.id];
          const tradePlans = copy.trades.flatMap((trade) => plansForTrade(plans, files, trade));
          const tradeLines = copy.trades.flatMap((trade) => tradeBoqLines(lines, trade));
          return (
            <li key={stage.id}>
              <Card>
                <CardHeader>
                  <CardTitle>
                    {index + 1}. {t(copy.title)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted">{t(copy.hint)}</p>
                  <p className="text-sm">
                    {t(stage.readiness === "ready" ? "stageReady" : stage.readiness === "estimate" ? "stageEstimate" : "stageMissing")}
                    {" · "}
                    {t("tradePlansCount", { count: stage.planCount })}
                    {tradeLines.length > 0 ? ` · ${t("tradeItemsCount", { count: tradeLines.length })}` : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {stage.canVisualize && (
                      <Button asChild size="sm">
                        <Link href={`${routes.project(projectId, "model")}?stage=${stage.id}`}>{t("openStageModel")}</Link>
                      </Button>
                    )}
                    {copy.trades.map((trade) => (
                      <Button key={trade} asChild size="sm" variant="outline">
                        <Link href={routes.trade(projectId, trade)}>{t(trade === "concrete" ? "tradeConcrete" : trade === "steel" ? "tradeSteel" : trade === "blocks" ? "tradeBlocks" : trade === "doors" ? "tradeDoors" : trade === "aluminum" ? "tradeAluminum" : trade === "gypsum" ? "tradeGypsum" : "tradePaint")}</Link>
                      </Button>
                    ))}
                    {!stage.canVisualize && (
                      <Button size="sm" variant="outline" onClick={onOpenPlans}>
                        {t("uploadPlan")}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ol>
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
    </div>
  );
}
