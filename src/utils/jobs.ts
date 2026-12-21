import type { FileJobPhase, FileJobState, JobStatus } from "@/types/domain";

export function isTerminalPhase(phase: FileJobPhase): boolean {
  return phase === "done" || phase === "failed";
}

export function overallPercent(job: Pick<FileJobState, "phase" | "progress">): number {
  switch (job.phase) {
    case "picking":
      return 0;
    case "uploading":
      return 15;
    case "queued":
      return 25;
    case "processing":
      return 30 + Math.floor((job.progress * 70) / 100);
    case "done":
      return 100;
    case "failed":
      return job.progress;
    default:
      return 0;
  }
}

export function sessionPercent(jobs: FileJobState[]): number {
  if (jobs.length === 0) return 0;
  const sum = jobs.reduce((total, job) => total + overallPercent(job), 0);
  return Math.min(100, Math.max(0, Math.round(sum / jobs.length)));
}

export function phaseFromJobStatus(status: JobStatus): FileJobPhase {
  switch (status) {
    case "done":
      return "done";
    case "failed":
      return "failed";
    case "processing":
      return "processing";
    default:
      return "queued";
  }
}

export interface JobErrorCopy {
  analysisFailed: string;
  errVisionJsonParse: string;
  errVisionTruncated: string;
  errVisionEmpty: string;
  errVisionNoResponse: string;
  errVisionRequestTooLarge: string;
  errVisionRateLimit: string;
  errDwgConversion: string;
  errFileNotFound: string;
  analysisTimedOut: string;
}

export function humanizeJobError(raw: string | null | undefined, copy: JobErrorCopy): string {
  if (!raw || raw.trim().length === 0) return copy.analysisFailed;
  const code = raw.trim();
  switch (code) {
    case "VISION_JSON_PARSE":
      return copy.errVisionJsonParse;
    case "VISION_TRUNCATED":
      return copy.errVisionTruncated;
    case "VISION_EMPTY":
      return copy.errVisionEmpty;
    case "VISION_NO_RESPONSE":
      return copy.errVisionNoResponse;
    case "VISION_REQUEST_TOO_LARGE":
      return copy.errVisionRequestTooLarge;
    case "VISION_RATE_LIMIT":
      return copy.errVisionRateLimit;
    case "VISION_FAILED":
      return copy.analysisFailed;
    case "DWG_CONVERSION":
      return copy.errDwgConversion;
    case "FILE_NOT_FOUND":
      return copy.errFileNotFound;
    default:
      return fuzzyJobError(code, copy);
  }
}

function fuzzyJobError(code: string, copy: JobErrorCopy): string {
  const lower = code.toLowerCase();
  if (lower.includes("json") || lower.includes("position")) return copy.errVisionJsonParse;
  if (lower.includes("request_too_large") || lower.includes("413")) return copy.errVisionRequestTooLarge;
  if (lower.includes("rate_limit") || lower.includes("429") || lower.includes("overloaded")) {
    return copy.errVisionRateLimit;
  }
  if (lower.includes("dwg")) return copy.errDwgConversion;
  if (lower.includes("timed out") || lower.includes("timeout")) return copy.analysisTimedOut;
  if (code.length > 180 || code.includes("\n") || code.includes(" at ")) return copy.analysisFailed;
  return code;
}

export function activeAiStep(input: {
  phases: FileJobPhase[];
  planCount: number;
  calcRunning: boolean;
  pipelineFailed: boolean;
  missingJobId: boolean;
}): number {
  if (input.pipelineFailed) {
    if (input.missingJobId) return 0;
    if (input.phases.some((phase) => phase === "failed")) return 2;
    return 5;
  }
  if (input.calcRunning) return 5;
  if (input.phases.some((phase) => phase === "uploading" || phase === "picking")) return 0;
  if (input.phases.some((phase) => phase === "queued")) return 1;
  if (input.phases.some((phase) => phase === "processing")) return 2;
  const busy = input.phases.some((phase) => !isTerminalPhase(phase));
  if (input.planCount > 0 && busy) return 3;
  if (input.planCount > 0) return 6;
  return 0;
}
