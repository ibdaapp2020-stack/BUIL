"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MockNotice } from "@/components/shared/chrome";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { plansForTrade, tradeBoqLines, tradeTotal, WORK_TRADES, type WorkTrade } from "@/lib/trades/work-trades";
import { repositoryMode } from "@/repositories";
import type { BoqResponse, FileJobState, Plan, PlanFile, Room } from "@/types/domain";
import { formatQty } from "@/utils/boq";
import { AiTab } from "@/features/projects/screens/ai-tab";

const TRADE_COPY: Record<WorkTrade, { title: "tradeGypsum" | "tradePaint" | "tradeSteel" | "tradeConcrete" | "tradeBlocks" | "tradeAluminum" | "tradeDoors"; blurb: "tradeGypsumBlurb" | "tradePaintBlurb" | "tradeSteelBlurb" | "tradeConcreteBlurb" | "tradeBlocksBlurb" | "tradeAluminumBlurb" | "tradeDoorsBlurb" }> = {
  gypsum: { title: "tradeGypsum", blurb: "tradeGypsumBlurb" },
  paint: { title: "tradePaint", blurb: "tradePaintBlurb" },
  steel: { title: "tradeSteel", blurb: "tradeSteelBlurb" },
  concrete: { title: "tradeConcrete", blurb: "tradeConcreteBlurb" },
  blocks: { title: "tradeBlocks", blurb: "tradeBlocksBlurb" },
  aluminum: { title: "tradeAluminum", blurb: "tradeAluminumBlurb" },
  doors: { title: "tradeDoors", blurb: "tradeDoorsBlurb" },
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

  return (
    <div className="space-y-4">
      {repositoryMode() !== "live" && <MockNotice />}
      <div className="rounded-xl border border-border bg-slate-50 px-4 py-3">
        <p className="font-semibold">{t("worksHubTitle")}</p>
        <p className="mt-1 text-sm text-muted">{t("worksHubHint")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={routes.project(projectId, "model")}>{t("openCombinedModel")}</Link>
        </Button>
        <Button variant="outline" onClick={onOpenPlans}>{t("uploadPlan")}</Button>
        <Button variant="outline" asChild>
          <Link href={routes.project(projectId, "boq")}>{t("openBoq")}</Link>
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {WORK_TRADES.map((trade) => {
          const tradePlans = plansForTrade(plans, files, trade);
          const tradeLines = tradeBoqLines(lines, trade);
          const total = tradeTotal(tradeLines);
          return (
            <Card key={trade}>
              <CardHeader>
                <CardTitle>{t(TRADE_COPY[trade].title)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted">{t(TRADE_COPY[trade].blurb)}</p>
                <p className="text-sm">
                  {t("tradePlansCount", { count: tradePlans.length })} · {t("tradeItemsCount", { count: tradeLines.length })}
                </p>
                <p className="text-lg font-bold">
                  {total == null ? t("noPrice") : `${formatQty(total)} ₪`}
                </p>
                <Button asChild size="sm">
                  <Link href={routes.trade(projectId, trade)}>{t("openTrade")}</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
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
