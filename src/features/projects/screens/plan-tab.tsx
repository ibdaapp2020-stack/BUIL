"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { OriginalFileViewer } from "@/components/plans/pdf-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { planKindOf } from "@/lib/trades/work-trades";
import { catalogSheet } from "@/lib/plans/sheetCatalog";
import { floorLabel } from "@/lib/plans/floorDetect";
import { planStageOf, type PlanStage } from "@/lib/plans/buildStages";
import type { FileJobState, Plan, PlanFile, Room } from "@/types/domain";
import { humanizeJobError, isTerminalPhase, overallPercent, sessionPercent } from "@/utils/jobs";

export function PlanTab({
  projectId,
  planId,
  plans,
  files,
  loading,
  uploading,
  jobs,
  onUpload,
  onRetryJob,
  onSelectPlan,
}: {
  projectId: string;
  planId: string | null;
  plans: Plan[];
  files: PlanFile[];
  loading: boolean;
  uploading: boolean;
  jobs: FileJobState[];
  onUpload: (files: File[]) => void;
  onRetryJob: (job: FileJobState) => void;
  onSelectPlan: (planId: string) => void;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const selectedPlan = plans.find((plan) => plan.id === planId);
  const selectedFile = files.find((file) => file.id === selectedPlan?.fileId) ?? files[0];
  const [planRooms, setPlanRooms] = useState<Room[]>([]);
  const groupedFiles = useMemo(() => {
    const stageOrder: PlanStage[] = ["site", "structure", "masonry", "openings", "finishes", "complete", "reference"];
    const stageLabel: Record<PlanStage, string> = {
      site: t("stageSite"),
      structure: t("stageStructure"),
      masonry: t("stageMasonry"),
      openings: t("stageOpenings"),
      finishes: t("stageFinishes"),
      complete: t("stageComplete"),
      reference: t("otherPlans"),
    };
    const groups = new Map<string, PlanFile[]>();
    for (const file of files) {
      const plan = plans.find((item) => item.fileId === file.id);
      const catalog = catalogSheet(file.originalName);
      const stage = plan ? planStageOf(plan, file) : "reference";
      const floor = typeof plan?.rawMeta?.floor === "number" ? plan.rawMeta.floor : catalog.floor;
      const key = floor == null ? stageLabel[stage] : `${stageLabel[stage]} · ${floorLabel(floor)}`;
      const list = groups.get(key) ?? [];
      list.push(file);
      groups.set(key, list);
    }
    return [...groups.entries()].sort((a, b) => {
      const stageA = stageOrder.findIndex((stage) => a[0].startsWith(stageLabel[stage]));
      const stageB = stageOrder.findIndex((stage) => b[0].startsWith(stageLabel[stage]));
      return stageA - stageB;
    });
  }, [files, plans, t]);

  useEffect(() => {
    if (!selectedPlan) {
      setPlanRooms([]);
      return;
    }
    let cancelled = false;
    void getRepository()
      .listRooms(projectId, selectedPlan.id)
      .then((rooms) => {
        if (!cancelled) setPlanRooms(rooms);
      })
      .catch(() => {
        if (!cancelled) setPlanRooms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, selectedPlan]);

  async function downloadPlan() {
    if (!selectedPlan) return;
    const file = await getRepository().downloadPlanFile(projectId, selectedPlan.fileId);
    const url = URL.createObjectURL(new Blob([file.bytes.slice()], { type: file.mime || "application/octet-stream" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <input
        id="plan-file-input"
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.ifc,application/pdf,image/png,image/jpeg"
        className="hidden"
        onChange={(event) => {
          const next = [...(event.target.files ?? [])];
          event.target.value = "";
          if (next.length) onUpload(next);
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const next = [...event.dataTransfer.files];
          if (next.length) onUpload(next);
        }}
        className={`w-full rounded-xl border-2 border-dashed p-8 text-center ${dragOver ? "border-primary bg-blue-50" : "border-border bg-white"}`}
      >
        <p className="font-bold">{uploading ? t("phaseUploading") : t("dropFiles")}</p>
        <p className="mt-1 text-sm text-muted">{t("uploadStageHint")}</p>
        <p className="mt-1 text-sm text-muted">{t("supportedFormats")}</p>
      </button>
      {jobs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("processingStatus")} · {sessionPercent(jobs)}%</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobs.map((job) => (
              <div key={`${job.fileName}-${job.jobId ?? job.phase}`}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold">{job.fileName}</span>
                  <Badge tone={job.phase === "failed" ? "red" : job.phase === "done" ? "green" : "blue"}>
                    {job.phase === "failed" ? t("jobFailed") : job.phase === "done" ? t("jobDone") : t("jobProcessing")}
                  </Badge>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100">
                  <div className="h-full bg-primary" style={{ width: `${overallPercent(job)}%` }} />
                </div>
                {job.error && <p className="mt-1 text-xs text-destructive">{humanizeJobError(job.error, errorCopy(t))}</p>}
                {job.phase === "failed" && job.jobId && (
                  <button type="button" className="text-xs font-bold text-primary" onClick={() => onRetryJob(job)}>
                    {t("retryThisFile")}
                  </button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{t("fileDetails")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted">{t("jobProcessing")}</p>
          ) : files.length === 0 ? (
            <p className="text-sm text-muted">{t("noPlansYet")}</p>
          ) : (
            <div className="space-y-4">
              {groupedFiles.map(([group, groupFiles]) => (
                <div key={group} className="space-y-2">
                  <p className="text-xs font-bold text-muted">{group}</p>
                  <ul className="space-y-2">
                    {groupFiles.map((file) => {
                      const plan = plans.find((item) => item.fileId === file.id);
                      return (
                        <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                          <button
                            type="button"
                            className="min-w-0 flex-1 text-start"
                            onClick={() => plan && onSelectPlan(plan.id)}
                          >
                            <p className="font-semibold">{file.originalName}</p>
                            <p className="text-xs text-muted">
                              {file.fileType} · {Math.round(file.size / 1024)} KB · {new Date(file.uploadedAt).toLocaleString()}
                              {plan ? ` · ${t(planKindLabel(planKindOf(plan, file)))}` : ""}
                            </p>
                          </button>
                          {plan && (
                            <Button size="sm" variant={plan.id === planId ? "primary" : "outline"} onClick={() => onSelectPlan(plan.id)}>
                              {t("openPlan")}
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      {selectedFile && selectedPlan && (
        <>
          <OriginalFileViewer
            projectId={projectId}
            fileId={selectedFile.id}
            fileName={selectedFile.originalName}
            rooms={planRooms}
          />
          <Button variant="outline" onClick={() => void downloadPlan()}>
            {t("downloadPlan")}
          </Button>
        </>
      )}
      {jobs.some((job) => !isTerminalPhase(job.phase)) && <p className="text-sm text-muted">{t("jobProcessing")}</p>}
    </div>
  );
}

function planKindLabel(kind: ReturnType<typeof planKindOf>): "tradeGypsum" | "tradePaint" | "tradeSteel" | "tradeConcrete" | "tradeBlocks" | "tradeAluminum" | "tradeDoors" | "planArchitectural" | "planUnknown" {
  if (kind === "gypsum") return "tradeGypsum";
  if (kind === "paint") return "tradePaint";
  if (kind === "steel") return "tradeSteel";
  if (kind === "concrete") return "tradeConcrete";
  if (kind === "blocks") return "tradeBlocks";
  if (kind === "aluminum") return "tradeAluminum";
  if (kind === "doors") return "tradeDoors";
  if (kind === "architectural") return "planArchitectural";
  return "planUnknown";
}

function errorCopy(t: (key: "analysisFailed" | "errVisionJsonParse" | "errVisionTruncated" | "errVisionEmpty" | "errVisionNoResponse" | "errVisionRequestTooLarge" | "errVisionRateLimit" | "errDwgConversion" | "errFileNotFound" | "analysisTimedOut") => string) {
  return {
    analysisFailed: t("analysisFailed"),
    errVisionJsonParse: t("errVisionJsonParse"),
    errVisionTruncated: t("errVisionTruncated"),
    errVisionEmpty: t("errVisionEmpty"),
    errVisionNoResponse: t("errVisionNoResponse"),
    errVisionRequestTooLarge: t("errVisionRequestTooLarge"),
    errVisionRateLimit: t("errVisionRateLimit"),
    errDwgConversion: t("errDwgConversion"),
    errFileNotFound: t("errFileNotFound"),
    analysisTimedOut: t("analysisTimedOut"),
  };
}
