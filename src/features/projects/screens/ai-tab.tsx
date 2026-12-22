"use client";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/toast-host";
import { useI18n } from "@/hooks/use-i18n";
import { repositoryMode } from "@/repositories";
import type { FileJobState } from "@/types/domain";
import { activeAiStep, humanizeJobError, isTerminalPhase } from "@/utils/jobs";

export function AiTab({
  jobs,
  planCount,
  calcRunning,
  pipelineError,
  onRunCalc,
  onRetryUpload,
  onRetryJob,
}: {
  jobs: FileJobState[];
  planCount: number;
  calcRunning: boolean;
  pipelineError: string | null;
  onRunCalc: () => void;
  onRetryUpload: () => void;
  onRetryJob: (job: FileJobState) => void;
}) {
  const { t } = useI18n();
  const steps = [t("aiStepScan"), t("aiStepScale"), t("aiStepWalls"), t("aiStepRooms"), t("aiStepBeams"), t("aiStepBoq")];
  const failed = jobs.filter((job) => job.phase === "failed");
  const allTerminal = jobs.length > 0 && jobs.every((job) => isTerminalPhase(job.phase));
  const pipelineFailed = pipelineError != null || (allTerminal && failed.length > 0);
  const sessionActive = jobs.some((job) => !isTerminalPhase(job.phase)) || calcRunning;
  const step = activeAiStep({
    phases: jobs.map((job) => job.phase),
    planCount,
    calcRunning,
    pipelineFailed,
    missingJobId: jobs.some((job) => job.phase === "failed" && !job.jobId),
  });
  const copy = {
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

  return (
    <div className="space-y-4">
      {pipelineError && (
        <>
          <InlineAlert message={humanizeJobError(pipelineError, copy)} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={sessionActive} onClick={onRetryUpload}>{t("tryAgain")}</Button>
            {failed.some((job) => job.jobId) && (
              <Button variant="outline" disabled={sessionActive} onClick={() => {
                const first = failed.find((job) => job.jobId);
                if (first) onRetryJob(first);
              }}>{t("retryFile")}</Button>
            )}
          </div>
        </>
      )}
      <div>
        <p className="text-base font-bold">{repositoryMode() === "live" ? t("claudeVision") : t("mockVisionTitle")}</p>
        <p className="text-sm text-muted">{repositoryMode() === "live" ? t("claudeVisionSub") : t("mockVisionSub")}</p>
      </div>
      {steps.map((label, index) => {
        const done = !pipelineFailed && index < step;
        const active = !pipelineFailed && index === step && sessionActive;
        const failedHere = pipelineFailed && index === step;
        return (
          <div key={label} className={`flex items-center gap-3 rounded-lg border px-3 py-3 ${failedHere ? "border-red-200 bg-red-50" : active ? "border-blue-200 bg-blue-50" : "border-border bg-white"}`}>
            <span className={`flex-1 text-sm ${done || active || failedHere ? "font-bold" : "text-muted"}`}>{label}</span>
            {failedHere ? "!" : active ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" /> : done ? "✓" : null}
          </div>
        );
      })}
      {failed.map((job) => (
        <div key={job.jobId ?? job.fileName} className="flex items-start justify-between gap-2 text-xs text-destructive">
          <p>{job.fileName}: {humanizeJobError(job.error, copy)}</p>
          {job.jobId && <button type="button" disabled={sessionActive} className="font-bold" onClick={() => onRetryJob(job)}>{t("retryFile")}</button>}
        </div>
      ))}
      <Button className="w-full" disabled={planCount === 0 || calcRunning || sessionActive} onClick={onRunCalc}>
        {calcRunning ? "…" : t("analyzePlans")}
      </Button>
    </div>
  );
}
