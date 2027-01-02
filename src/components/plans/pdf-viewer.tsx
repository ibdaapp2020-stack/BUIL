"use client";

import { useEffect, useState } from "react";
import { DxfDrawingView } from "@/components/plans/dxf-viewer";
import { IfcModelView } from "@/components/plans/ifc-viewer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/hooks/use-i18n";
import { isDxfPlan, isIfcPlan } from "@/lib/plans/fileKind";
import { getRepository } from "@/repositories";
import { FloorPlanCanvas } from "@/components/shared/floor-plan-canvas";
import type { Room } from "@/types/domain";

export function OriginalFileViewer({
  projectId,
  fileId,
  fileName,
  rooms = [],
}: {
  projectId: string;
  fileId: string;
  fileName: string;
  rooms?: Room[];
}) {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [kind, setKind] = useState<"pdf" | "image" | "dxf" | "ifc" | "none">("none");
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    void getRepository()
      .downloadPlanFile(projectId, fileId)
      .then((file) => {
        if (cancelled) return;
        const header = new TextDecoder().decode(file.bytes.slice(0, 24));
        const mime = file.mime ?? "";
        const name = file.filename || fileName;
        setBytes(file.bytes);
        if (header.startsWith("%PDF") || mime.includes("pdf")) {
          objectUrl = URL.createObjectURL(new Blob([file.bytes.slice()], { type: "application/pdf" }));
          setKind("pdf");
          setUrl(objectUrl);
          return;
        }
        if (mime.startsWith("image/")) {
          objectUrl = URL.createObjectURL(new Blob([file.bytes.slice()], { type: mime }));
          setKind("image");
          setUrl(objectUrl);
          return;
        }
        if (isDxfPlan(file.bytes, mime, name)) {
          setKind("dxf");
          setUrl(null);
          return;
        }
        if (isIfcPlan(file.bytes, mime, name)) {
          setKind("ifc");
          setUrl(null);
          return;
        }
        setKind("none");
        setUrl(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId, fileName, projectId]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>{kind === "dxf" ? t("cadPreview") : kind === "ifc" ? t("ifcPreview") : t("originalPdf")}</CardTitle>
        <div className="flex gap-1">
          <Button variant="outline" size="sm" onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))} aria-label={t("zoomOut")}>−</Button>
          <Button variant="outline" size="sm" onClick={() => setZoom((value) => Math.min(3, value + 0.25))} aria-label={t("zoomIn")}>+</Button>
          {kind === "pdf" && (
            <>
              <Button variant="outline" size="sm" onClick={() => setPage((value) => Math.max(1, value - 1))}>{t("prevPage")}</Button>
              <Button variant="outline" size="sm" onClick={() => setPage((value) => value + 1)}>{t("nextPage")}</Button>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {kind === "none" && !error && rooms.length === 0 && <p className="text-sm text-muted">{t("pdfUnavailable")}</p>}
        {kind === "none" && !error && rooms.length > 0 && (
          <FloorPlanCanvas
            rooms={rooms}
            hint={t("planFallbackHint")}
            roomCountLabel={t("planRoomCount", { count: rooms.length })}
            onRoomTap={() => undefined}
          />
        )}
        {kind === "dxf" && bytes && (
          <div className="overflow-auto rounded-lg border border-border bg-slate-50" style={{ height: 480 }}>
            <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center", width: `${100 / zoom}%` }}>
              <DxfDrawingView bytes={bytes} title={fileName} />
            </div>
          </div>
        )}
        {kind === "ifc" && bytes && <IfcModelView bytes={bytes} failedLabel={t("ifcLoadFailed")} />}
        {url && (
          <div className="overflow-auto rounded-lg border border-border bg-slate-50" style={{ height: 480 }}>
            <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center", width: `${100 / zoom}%` }}>
              {kind === "pdf" ? (
                <iframe title={fileName} src={`${url}#page=${page}`} className="h-[480px] w-full" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={fileName} className="mx-auto max-w-full" />
              )}
            </div>
          </div>
        )}
        {kind === "pdf" && <p className="mt-2 text-xs text-muted">{t("pageOf", { page, total: "—" })}</p>}
      </CardContent>
    </Card>
  );
}
