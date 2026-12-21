"use client";

import { useMemo, useRef } from "react";
import { FloorPlanCanvas } from "@/components/shared/floor-plan-canvas";
import { PlanViewer } from "@/features/projects/screens/plan-viewer";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository, repositoryMode } from "@/repositories";
import type { FileJobState, Plan, Room } from "@/types/domain";
import { formatQty, roomColor } from "@/utils/boq";
import { extractBbox, roomTypeOf } from "@/utils/floor-plan";
import { humanizeJobError, isTerminalPhase, overallPercent, sessionPercent } from "@/utils/jobs";

export function PlanTab({
  projectId,
  planId,
  plans,
  rooms,
  loading,
  uploading,
  jobs,
  onUpload,
  onRenameRoom,
  onRetryJob,
  onSelectPlan,
}: {
  projectId: string;
  planId: string | null;
  plans: Plan[];
  rooms: Room[];
  loading: boolean;
  uploading: boolean;
  jobs: FileJobState[];
  onUpload: (files: File[]) => void;
  onRenameRoom: (roomId: string, name: string) => void;
  onRetryJob: (job: FileJobState) => void;
  onSelectPlan: (planId: string) => void;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const withBbox = useMemo(() => rooms.filter((room) => extractBbox(room)), [rooms]);
  const step = jobs.some((job) => !isTerminalPhase(job.phase)) ? 1 : rooms.length > 0 ? 2 : 0;

  const selectedPlan = plans.find((plan) => plan.id === planId);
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
    <div className="space-y-4 p-4 pb-24">
      {repositoryMode() !== "live" && (
        <p className="rounded-xl border border-kam-warning/50 bg-kam-card px-3 py-2 text-xs leading-5 text-kam-secondary">
          {t(repositoryMode() === "local" ? "localVisionNotice" : "mockVisionNotice")}
        </p>
      )}
      <input
        id="plan-file-input"
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.dwg,application/pdf,image/png,image/jpeg"
        className="hidden"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) onUpload(files);
        }}
      />
      {jobs.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-kam-border bg-kam-card p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold">{t("uploadProgress")}</p>
            <p className="text-xs text-kam-muted">{sessionPercent(jobs)}%</p>
          </div>
          <div className="h-1.5 overflow-hidden rounded bg-kam-border">
            <div className="h-full bg-kam-bright" style={{ width: `${sessionPercent(jobs)}%` }} />
          </div>
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li key={`${job.fileName}-${job.jobId ?? job.phase}`} className="text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{job.fileName}</span>
                  <span className={job.phase === "failed" ? "text-kam-error" : "text-kam-muted"}>
                    {job.phase === "failed" ? t("jobFailed") : job.phase === "done" ? t("jobDone") : t("jobProcessing")}
                  </span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded bg-kam-border">
                  <div className="h-full bg-kam-accent" style={{ width: `${overallPercent(job)}%` }} />
                </div>
                {job.error && <p className="mt-1 text-xs text-kam-error">{humanizeJobError(job.error, errorCopy(t))}</p>}
                {job.phase === "failed" && job.jobId && (
                  <button type="button" className="text-xs font-bold text-kam-bright" onClick={() => onRetryJob(job)}>
                    {t("retryThisFile")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Pipeline current={step} labels={[t("stepUpload"), t("stepVision"), t("stepValidate"), t("stepCalculate")]} />
      <div className="flex items-center gap-3 rounded-2xl border border-kam-accent/35 bg-kam-card p-3.5">
        <p className="flex-1 text-sm text-kam-secondary">{t("tapRoomHint")}</p>
        <span className="rounded-full border border-kam-accent/40 bg-kam-accent/15 px-2.5 py-1 text-[11px] font-bold text-kam-bright">
          {t("siStandard")}
        </span>
      </div>
      {plans.length > 1 && (
        <div className="rounded-2xl border border-kam-border bg-kam-card p-3">
          <p className="mb-2 text-sm font-bold">{t("plansSection")}</p>
          <p className="mb-2 text-xs text-kam-muted">{t("plansCount", { count: plans.length })}</p>
          <div className="flex flex-wrap gap-2">
            {plans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => onSelectPlan(plan.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${plan.id === planId ? "bg-kam-accent text-white" : "bg-kam-elevated text-kam-secondary"}`}
              >
                {t("planLabel", { id: plan.id.slice(0, 8) })}
              </button>
            ))}
          </div>
        </div>
      )}
      {loading ? (
        <div className="grid place-items-center py-8">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" />
        </div>
      ) : rooms.length === 0 ? (
        <UploadCard uploading={uploading} onClick={() => inputRef.current?.click()} onFiles={onUpload} />
      ) : (
        <>
          {withBbox.length > 0 && (
            <FloorPlanCanvas
              rooms={rooms}
              hint={t("planCanvasHint")}
              roomCountLabel={t("planRoomCount", { count: withBbox.length })}
              onRoomTap={onRenameRoom}
            />
          )}
          <section className="rounded-2xl border border-kam-border bg-kam-elevated p-3">
            <p className="mb-2 text-sm font-extrabold text-kam-bright">🏠 {t("planRoomCount", { count: rooms.length })}</p>
            <div className="grid grid-cols-2 gap-2">
              {rooms.map((room) => {
                const color = roomColor(room.name, roomTypeOf(room));
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onRenameRoom(room.id, room.name)}
                    className="rounded-xl border p-3 text-start"
                    style={{ background: `${color}38`, borderColor: `${color}88` }}
                  >
                    <span className="block text-sm font-bold">{room.name}</span>
                    {room.areaM2 > 0 && (
                      <span className="text-xs font-semibold" style={{ color }}>
                        {formatQty(room.areaM2)}m²
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
          <UploadCard uploading={uploading} onClick={() => inputRef.current?.click()} onFiles={onUpload} />
          {planId && selectedPlan && (
            <button type="button" className="text-xs font-bold text-kam-bright" onClick={() => void downloadPlan()}>
              {t("downloadPlan")}
            </button>
          )}
          {planId && <PlanViewer projectId={projectId} planId={planId} />}
        </>
      )}
    </div>
  );
}

function UploadCard({
  uploading,
  onClick,
  onFiles,
}: {
  uploading: boolean;
  onClick: () => void;
  onFiles: (files: File[]) => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      disabled={uploading}
      onClick={onClick}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const files = [...event.dataTransfer.files];
        if (files.length) onFiles(files);
      }}
      className="w-full rounded-2xl border border-kam-accent/40 bg-kam-card p-5 text-center"
    >
      <div className="text-3xl">{uploading ? "☁️" : "📎"}</div>
      <p className="mt-2 font-bold">{uploading ? t("phaseUploading") : t("tapToSelectFiles")}</p>
      <p className="text-xs text-kam-muted">{t("supportedFormats")}</p>
      {uploading && <div className="mt-3 h-1.5 animate-pulse rounded bg-kam-bright" />}
    </button>
  );
}

function Pipeline({ current, labels }: { current: number; labels: string[] }) {
  return (
    <div className="flex items-center gap-1 rounded-2xl border border-kam-border bg-kam-card px-2 py-3">
      {labels.map((label, index) => (
        <div key={label} className="flex min-w-0 flex-1 items-center gap-1">
          <div className="min-w-0 flex-1 text-center">
            <div className={`mx-auto grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${index <= current ? "bg-kam-accent text-white" : "bg-kam-border text-kam-muted"}`}>
              {index + 1}
            </div>
            <p className={`mt-1 truncate text-[10px] ${index <= current ? "text-kam-bright" : "text-kam-muted"}`}>{label}</p>
          </div>
          {index < labels.length - 1 && <span className={`h-0.5 w-3 ${index < current ? "bg-kam-accent" : "bg-kam-border"}`} />}
        </div>
      ))}
    </div>
  );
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
