"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getRepository } from "@/repositories";
import type { ProjectSummary } from "@/types/domain";

export function ProjectCard({
  project,
  labels,
  onOpen,
  onEdit,
}: {
  project: ProjectSummary;
  labels: {
    open: string;
    edit: string;
    plans: string;
    rooms: string;
    updated: string;
    noPreview: string;
    noAddress: string;
    actions: string;
  };
  onOpen: () => void;
  onEdit: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const preview = useProjectPreview(project);

  return (
    <Card className="overflow-hidden">
      <button type="button" className="block w-full text-start" onClick={onOpen}>
        <div className="grid h-36 place-items-center bg-slate-100 text-sm text-muted">
          {preview ? (
            // Preview is shown only when the file itself is an image belonging to this project.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            labels.noPreview
          )}
        </div>
        <div className="space-y-2 p-4">
          <h3 className="truncate text-base font-bold">{project.title}</h3>
          <p className="truncate text-sm text-muted">{project.address || labels.noAddress}</p>
          <div className="flex flex-wrap gap-2">
            <Badge>{labels.plans}: {project.planCount}</Badge>
            <Badge>{labels.rooms}: {project.roomCount}</Badge>
          </div>
          <p className="text-xs text-muted">
            {labels.updated}: {new Date(project.updatedAt).toLocaleDateString()}
          </p>
        </div>
      </button>
      <div className="relative flex items-center justify-between border-t border-border px-3 py-2">
        <Button variant="outline" size="sm" onClick={onOpen}>
          {labels.open}
        </Button>
        <Button variant="ghost" size="icon" aria-label={labels.actions} onClick={() => setMenu((open) => !open)}>
          <MoreHorizontal size={16} />
        </Button>
        {menu && (
          <div className="absolute end-3 bottom-12 z-10 rounded-lg border border-border bg-white p-1 shadow-lg">
            <button type="button" className="block w-full rounded-md px-3 py-2 text-start text-sm hover:bg-slate-50" onClick={() => { setMenu(false); onEdit(); }}>
              {labels.edit}
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}

export function useProjectPreview(project: ProjectSummary): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!project.previewFileId) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    void getRepository()
      .downloadPlanFile(project.id, project.previewFileId)
      .then((file) => {
        if (cancelled) return;
        if (!(file.mime ?? project.previewMime ?? "").startsWith("image/")) return;
        objectUrl = URL.createObjectURL(new Blob([file.bytes.slice()], { type: file.mime || "image/*" }));
        setUrl(objectUrl);
      })
      .catch(() => setUrl(null));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [project.id, project.previewFileId, project.previewMime]);
  return project.previewFileId ? url : null;
}
