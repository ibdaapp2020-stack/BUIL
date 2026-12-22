"use client";

import { useCallback, useEffect, useState } from "react";
import { getRepository } from "@/repositories";
import type { Project, ProjectSummary } from "@/types/domain";

export async function loadProjectSummary(project: Project): Promise<ProjectSummary> {
  const repo = getRepository();
  const detail = await repo.getProject(project.id);
  let roomCount = 0;
  for (const plan of detail.plans) {
    const rooms = await repo.listRooms(project.id, plan.id);
    roomCount += rooms.length;
  }
  let boqItemCount = 0;
  try {
    const boq = await repo.getBoq(project.id, { lang: "he" });
    boqItemCount = boq.boq.length;
  } catch {
    boqItemCount = 0;
  }
  const preview = detail.files.find((file) => file.fileType === "image" || file.mime.startsWith("image/")) ?? null;
  return {
    ...project,
    planCount: detail.plans.length,
    roomCount,
    previewFileId: preview?.id ?? null,
    previewMime: preview?.mime ?? null,
    hasBoq: boqItemCount > 0,
    boqItemCount,
  };
}

export function useProjectSummaries(projects: Project[]) {
  const [summaries, setSummaries] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await Promise.all(projects.map((project) => loadProjectSummary(project)));
      setSummaries(rows);
    } finally {
      setLoading(false);
    }
  }, [projects]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return { summaries, loading, reload: load };
}
