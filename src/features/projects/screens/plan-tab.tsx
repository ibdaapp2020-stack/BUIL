"use client";

import { useRef, useState } from "react";
import { OriginalFileViewer } from "@/components/plans/pdf-viewer";
import { MockNotice } from "@/components/shared/chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository, repositoryMode } from "@/repositories";
import { planKindOf } from "@/lib/trades/work-trades";
import type { FileJobState, Plan, PlanFile } from "@/types/domain";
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
      {repositoryMode() !== "live" && <MockNotice />}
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
            <ul className="space-y-2">
              {files.map((file) => {
                const plan = plans.find((item) => item.fileId === file.id);
                return (
                  <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                    <div>
                      <p className="font-semibold">{file.originalName}</p>
                      <p className="text-xs text-muted">
                        {file.fileType} · {Math.round(file.size / 1024)} KB · {new Date(file.uploadedAt).toLocaleString()}
                        {plan ? ` · ${t(planKindLabel(planKindOf(plan, file)))}` : ""}
                      </p>
                    </div>
                    {plan && (
                      <Button size="sm" variant={plan.id === planId ? "primary" : "outline"} onClick={() => onSelectPlan(plan.id)}>
                        {t("planLabel", { id: plan.id.slice(0, 8) })}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      {selectedFile && selectedPlan && (
        <>
          <OriginalFileViewer projectId={projectId} fileId={selectedFile.id} fileName={selectedFile.originalName} />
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
