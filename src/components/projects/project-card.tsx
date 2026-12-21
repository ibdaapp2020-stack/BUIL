"use client";

import { Pencil } from "lucide-react";
import { ForwardChevron } from "@/components/shared/chrome";
import type { Project } from "@/types/domain";

export function ProjectCard({
  project,
  renameLabel,
  onOpen,
  onRename,
}: {
  project: Project;
  renameLabel: string;
  onOpen: () => void;
  onRename: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-kam-border bg-kam-card p-4">
      <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-start" onClick={onOpen}>
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-kam-accent/15 text-xl">📂</span>
        <span className="min-w-0">
          <span className="block truncate font-bold">{project.title}</span>
          {project.address && <span className="block truncate text-xs text-kam-muted">{project.address}</span>}
        </span>
      </button>
      <button type="button" aria-label={renameLabel} onClick={onRename} className="text-kam-muted">
        <Pencil size={18} />
      </button>
      <ForwardChevron />
    </div>
  );
}
