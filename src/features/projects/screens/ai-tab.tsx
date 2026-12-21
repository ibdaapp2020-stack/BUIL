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
  const steps = [
    [t("aiStepScan"), "🔍"],
    [t("aiStepScale"), "📏"],
    [t("aiStepWalls"), "🧱"],
    [t("aiStepRooms"), "🏠"],
    [t("aiStepBeams"), "⚙️"],
    [t("aiStepBoq"), "🧮"],
  ] as const;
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
    <div className="space-y-4 p-4">
      {repositoryMode() !== "live" && (
        <p className="rounded-xl border border-kam-warning/50 bg-kam-card px-3 py-2 text-xs leading-5 text-kam-secondary">
          {t(repositoryMode() === "local" ? "localVisionNotice" : "mockVisionNotice")}
        </p>
      )}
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
      <section className={`space-y-3 rounded-2xl border bg-kam-card p-4 ${pipelineFailed ? "border-kam-error/50" : "border-kam-border"}`}>
        {jobs.length > 0 && (
          <span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${pipelineFailed ? "bg-kam-error/15 text-kam-error" : "bg-kam-accent/15 text-kam-bright"}`}>
            {failed.length > 0
              ? t("uploadPartialFail", { done: jobs.filter((job) => job.phase === "done").length, failed: failed.length })
              : t("filesBadge", { count: jobs.length })}
          </span>
        )}
        <div className="flex gap-2 overflow-x-auto">
          {jobs.map((job) => (
            <button
              key={`${job.fileName}-${job.jobId ?? "local"}`}
              type="button"
              disabled={!(job.phase === "failed" && job.jobId && !sessionActive)}
              onClick={() => onRetryJob(job)}
              className="shrink-0 rounded-full border border-kam-border bg-kam-elevated px-3 py-1 text-xs"
            >
              {job.fileName}
            </button>
          ))}
        </div>
        <div>
          <p className="text-base font-extrabold text-kam-bright">
            {repositoryMode() === "live" ? `🤖 ${t("claudeVision")}` : t("mockVisionTitle")}
          </p>
          <p className="text-xs text-kam-muted">{repositoryMode() === "live" ? t("claudeVisionSub") : t("mockVisionSub")}</p>
        </div>
        {steps.map(([label, icon], index) => {
          const done = !pipelineFailed && index < step;
          const active = !pipelineFailed && index === step && sessionActive;
          const failedHere = pipelineFailed && index === step;
          return (
            <div key={label} className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${failedHere ? "border-kam-error/50 bg-kam-error/10" : active ? "border-kam-accent/50 bg-kam-accent/10" : "border-kam-border bg-kam-elevated"}`}>
              <span>{icon}</span>
              <span className={`flex-1 text-sm ${done || active || failedHere ? "font-bold" : "text-kam-muted"}`}>{label}</span>
              {failedHere ? "⚠️" : active ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" /> : done ? "✓" : null}
            </div>
          );
        })}
        {failed.map((job) => (
          <div key={job.jobId ?? job.fileName} className="flex items-start justify-between gap-2 text-xs text-kam-error">
            <p>{job.fileName}: {humanizeJobError(job.error, copy)}</p>
            {job.jobId && <button type="button" disabled={sessionActive} className="font-bold" onClick={() => onRetryJob(job)}>{t("retryFile")}</button>}
          </div>
        ))}
      </section>
      <Button className="w-full" disabled={planCount === 0 || calcRunning || sessionActive} onClick={onRunCalc}>
        {calcRunning ? "…" : `🤖 ${t("analyzePlans")}`}
      </Button>
    </div>
  );
}
