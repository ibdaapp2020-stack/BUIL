"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_UPLOAD_FILES, isAllowedPlanFile } from "@/config/env";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { RepositoryError } from "@/repositories/repository";
import { useDialogStore } from "@/store/dialog-store";
import { toast } from "@/store/toast-store";
import { modelPlanId } from "@/lib/model3d/house-model";
import type { BoqResponse, FileJobState, Plan, PlanElement, PlanFile, Project, Room, RoomUpdateInput } from "@/types/domain";
import { humanizeJobError, isTerminalPhase, phaseFromJobStatus, type JobErrorCopy } from "@/utils/jobs";

function messageOf(error: unknown): string {
  if (error instanceof RepositoryError || error instanceof Error) return error.message;
  return String(error);
}

function latestPlanId(plans: Plan[]): string | null {
  if (plans.length === 0) return null;
  return [...plans].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.id ?? null;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export function useProjectWorkspace(projectId: string, initialTab: number) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const prompt = useDialogStore((state) => state.prompt);
  const confirm = useDialogStore((state) => state.confirm);
  const [project, setProject] = useState<Project | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planId, setPlanId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [modelRooms, setModelRooms] = useState<Room[]>([]);
  const [files, setFiles] = useState<PlanFile[]>([]);
  const [elements, setElements] = useState<PlanElement[]>([]);
  const [boq, setBoq] = useState<BoqResponse | null>(null);
  const [jobs, setJobs] = useState<FileJobState[]>([]);
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [calcRunning, setCalcRunning] = useState(false);
  const [boqLoading, setBoqLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const wasActive = useRef(false);

  const copy = useCallback((): JobErrorCopy => ({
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
  }), [t]);

  const loadBoq = useCallback(async () => {
    setBoqLoading(true);
    try {
      setBoq(await getRepository().getBoq(projectId, { lang: locale }));
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setBoqLoading(false);
    }
  }, [locale, projectId]);

  const load = useCallback(async (quiet = false) => {
    await Promise.resolve();
    if (!quiet) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await getRepository().getProject(projectId);
      const nextPlan = latestPlanId(data.plans);
      const nextModelPlan = modelPlanId(data.plans);
      setProject(data.project);
      setPlans(data.plans);
      setFiles(data.files);
      setPlanId(nextPlan);
      const latestRooms = nextPlan ? await getRepository().listRooms(projectId, nextPlan) : [];
      setRooms(latestRooms);
      setModelRooms(
        nextModelPlan && nextModelPlan !== nextPlan
          ? await getRepository().listRooms(projectId, nextModelPlan)
          : latestRooms,
      );
      setElements(nextPlan ? await getRepository().listElements(projectId, nextPlan) : []);
      setError(null);
      await loadBoq();
    } catch (err) {
      const text = messageOf(err);
      setError(text);
      if (quiet) toast.error(text);
    } finally {
      setLoading(false);
    }
  }, [loadBoq, projectId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const pending = jobs.filter((job) => job.jobId && !isTerminalPhase(job.phase));
    if (pending.length === 0) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      try {
        const remote = await getRepository().getJobs(pending.map((job) => job.jobId ?? "").filter(Boolean));
        setJobs((current) =>
          current.map((job) => {
            const match = remote.find((item) => item.id === job.jobId);
            if (!match) return job;
            return {
              ...job,
              phase: phaseFromJobStatus(match.status),
              progress: match.progress,
              error: match.error ?? undefined,
            };
          }),
        );
      } catch {
        /* Keep polling; a single miss should not kill the session. */
      }
      if (!stop) window.setTimeout(() => void tick(), 500);
    };
    const timer = window.setTimeout(() => void tick(), 350);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [jobs]);

  useEffect(() => {
    const active = jobs.some((job) => !isTerminalPhase(job.phase));
    const finished = wasActive.current && !active && jobs.length > 0;
    wasActive.current = active;
    if (!finished) return;
    const snapshot = jobs;
    const timer = window.setTimeout(() => {
      const failed = snapshot.filter((job) => job.phase === "failed");
      if (failed.length === 0) {
        setPipelineError(null);
        toast.success(t("analysisComplete"));
      } else if (failed.length === snapshot.length) {
        const raw = failed[0]?.error ?? t("analysisFailed");
        setPipelineError(raw);
        toast.error(humanizeJobError(raw, copy()));
      } else {
        const text = t("analysisCompleteWithFailures", { failed: failed.length, total: snapshot.length });
        setPipelineError(text);
        toast.error(text);
      }
      void load(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [copy, jobs, load, t]);

  async function renameProject() {
    const current = project?.title ?? "";
    const next = await prompt({
      title: t("renameProject"),
      label: t("projectName"),
      initialValue: current,
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
      icon: "✏️",
    });
    if (!next || next === current) return;
    try {
      const data = await getRepository().updateProject(projectId, { title: next });
      setProject(data.project);
      toast.success(t("projectRenamed"));
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  async function deleteProject() {
    const title = project?.title ?? t("project");
    const ok = await confirm({
      title: t("deleteProject"),
      message: t("deleteProjectConfirm", { title }),
      confirmLabel: t("deleteProject"),
      cancelLabel: t("cancel"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await getRepository().deleteProject(projectId);
      toast.success(t("projectDeleted"));
      router.push(routes.projects);
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  async function uploadList(list: File[]) {
    const allowed = list.filter((file) => isAllowedPlanFile(file.name));
    if (allowed.length === 0) {
      toast.error(t("supportedFormats"));
      return;
    }
    if (list.length > MAX_UPLOAD_FILES) toast.info(t("maxFilesWarning", { max: MAX_UPLOAD_FILES }));
    const batch = allowed.slice(0, MAX_UPLOAD_FILES);
    setJobs(batch.map((file) => ({ fileName: file.name, phase: "picking", progress: 0 })));
    setUploading(true);
    setPipelineError(null);
    wasActive.current = true;
    try {
      await getRepository().uploadFiles(
        projectId,
        batch.map((file) => ({ name: file.name, type: file.type, size: file.size, blob: file })),
        {
          onFileStart: (index) => {
            setJobs((current) =>
              current.map((job, jobIndex) =>
                jobIndex === index - 1 ? { ...job, phase: "uploading" } : job,
              ),
            );
          },
          onFileDone: (index, _total, result) => {
            setJobs((current) =>
              current.map((job, jobIndex) =>
                jobIndex === index - 1
                  ? result.jobId
                    ? { ...job, jobId: result.jobId, phase: "queued" }
                    : { ...job, phase: "failed", error: t("queueDidNotStart") }
                  : job,
              ),
            );
          },
        },
      );
    } catch (err) {
      const text = messageOf(err);
      setJobs((current) =>
        current.map((job) => (isTerminalPhase(job.phase) ? job : { ...job, phase: "failed", error: text })),
      );
      setPipelineError(text);
      toast.error(text);
    } finally {
      setUploading(false);
    }
  }

  async function retryJob(job: FileJobState) {
    if (!job.jobId) return;
    setJobs((current) =>
      current.map((item) =>
        item.jobId === job.jobId ? { ...item, phase: "queued", progress: 0, error: undefined } : item,
      ),
    );
    setPipelineError(null);
    setUploading(true);
    wasActive.current = true;
    toast.info(t("retryingFile"));
    try {
      await getRepository().retryVisionJob(projectId, job.jobId);
    } catch (err) {
      const text = messageOf(err);
      setJobs((current) =>
        current.map((item) => (item.jobId === job.jobId ? { ...item, phase: "failed", error: text } : item)),
      );
      toast.error(humanizeJobError(text, copy()));
    } finally {
      setUploading(false);
    }
  }

  async function runCalc() {
    setCalcRunning(true);
    setPipelineError(null);
    try {
      const started = await getRepository().runCalc(projectId);
      if (!started.jobId) throw new RepositoryError(t("queueDidNotStart"));
      const startedAt = Date.now();
      let status = "queued";
      let err: string | null = null;
      while (Date.now() - startedAt < 15 * 60 * 1000) {
        const job = await getRepository().getJob(started.jobId);
        status = job.status;
        err = job.error;
        if (status === "done" || status === "failed") break;
        await sleep(500);
      }
      if (status !== "done" && status !== "failed") throw new RepositoryError(t("calcTimedOut"));
      if (status === "failed") {
        throw new RepositoryError(err === "CALC_FAILED" || !err ? t("calcFailed") : err);
      }
      await loadBoq();
      toast.success(t("calcComplete"));
    } catch (err) {
      const text = messageOf(err);
      setPipelineError(text);
      toast.error(text);
    } finally {
      setCalcRunning(false);
    }
  }

  async function selectPlan(id: string) {
    setPlanId(id);
    try {
      setRooms(await getRepository().listRooms(projectId, id));
      setElements(await getRepository().listElements(projectId, id));
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  async function renameRoom(roomId: string, currentName: string) {
    if (!planId) return;
    const next = await prompt({
      title: t("roomName"),
      label: t("roomName"),
      hint: t("roomRenameHint"),
      initialValue: currentName,
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
      icon: "🏠",
    });
    if (!next || next === currentName) return;
    try {
      await getRepository().updateRoom(projectId, planId, roomId, { name: next });
      setRooms(await getRepository().listRooms(projectId, planId));
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  async function saveRoom(roomId: string, input: RoomUpdateInput) {
    if (!planId) return;
    try {
      await getRepository().updateRoom(projectId, planId, roomId, input);
      setRooms(await getRepository().listRooms(projectId, planId));
      toast.success(t("roomSaved"));
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  async function promptEditProject() {
    const title = await prompt({
      title: t("editProject"),
      label: t("projectName"),
      initialValue: project?.title ?? "",
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
    });
    if (!title) return;
    const address = await prompt({
      title: t("projectAddress"),
      label: t("projectAddress"),
      initialValue: project?.address ?? "",
      confirmLabel: t("save"),
      cancelLabel: t("cancel"),
    });
    await editProject({ title, address: address ?? "" });
  }

  async function editProject(input: { title: string; address?: string }) {
    try {
      const data = await getRepository().updateProject(projectId, input);
      setProject(data.project);
      toast.success(t("projectRenamed"));
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  return {
    project,
    plans,
    planId,
    selectPlan,
    rooms,
    modelRooms,
    files,
    elements,
    boq,
    jobs,
    tab,
    setTab,
    loading,
    uploading,
    calcRunning,
    boqLoading,
    error,
    pipelineError,
    load,
    loadBoq,
    renameProject,
    promptEditProject,
    deleteProject,
    uploadList,
    retryJob,
    runCalc,
    renameRoom,
    saveRoom,
    editProject,
  };
}
