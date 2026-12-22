"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { useDialogStore } from "@/store/dialog-store";
import { toast } from "@/store/toast-store";
import type { PlanElement } from "@/types/domain";

function colorFor(score: number): string {
  if (score >= 90) return "#059669";
  if (score >= 70) return "#d97706";
  return "#dc2626";
}

export function PlanViewer({ projectId, planId }: { projectId: string; planId: string }) {
  const { t } = useI18n();
  const promptTwo = useDialogStore((state) => state.promptTwo);
  const [elements, setElements] = useState<PlanElement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    await Promise.resolve();
    setLoading(true);
    setError(null);
    try {
      setElements(await getRepository().listElements(projectId, planId));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, projectId]);

  async function confirm(element: PlanElement) {
    try {
      if (element.confidenceScore < 70) {
        const values = await promptTwo({
          title: t("enterDimensions"),
          firstLabel: t("widthM"),
          secondLabel: t("heightM"),
          firstValue: "0.9",
          secondValue: "2.8",
          confirmLabel: t("save"),
          cancelLabel: t("cancel"),
        });
        if (!values) return;
        await getRepository().confirmElement(projectId, planId, element.id, {
          action: "edit",
          corrected_dimensions: {
            width_m: Number(values.first),
            height_m: Number(values.second),
          },
        });
      } else {
        await getRepository().confirmElement(projectId, planId, element.id, { action: "accept" });
      }
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  async function batch() {
    const ids = elements
      .filter((element) => element.confidenceScore >= 70 && element.confidenceScore < 90)
      .map((element) => element.id);
    if (ids.length === 0) return;
    try {
      await getRepository().batchConfirm(projectId, planId, ids);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-6">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-2 text-center">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" onClick={() => void load()}>{t("tryAgain")}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-border bg-slate-50 px-3 py-2 text-sm text-muted">{t("canvasSchematic")}</p>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("validateElements")}</CardTitle>
          <Button variant="outline" size="sm" onClick={() => void batch()}>
            {t("confirmBatch")}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="relative h-[220px] overflow-hidden rounded-lg border border-border bg-slate-50">
            {elements.map((element) => {
              const bbox = element.geometry?.bbox;
              if (!bbox || bbox.length < 4) return null;
              const left = Number(bbox[0]);
              const top = Number(bbox[1]);
              const width = Math.abs(Number(bbox[2]) - left);
              const height = Math.abs(Number(bbox[3]) - top);
              const color = colorFor(element.confidenceScore);
              return (
                <button
                  key={element.id}
                  type="button"
                  aria-label={`${element.type} — ${Math.round(element.confidenceScore)}%`}
                  onClick={() => void confirm(element)}
                  className="absolute border-2"
                  style={{ left, top, width, height, background: `${color}33`, borderColor: color }}
                />
              );
            })}
          </div>
          <ul>
            {elements.map((element) => (
              <li key={element.id}>
                <button type="button" onClick={() => void confirm(element)} className="flex w-full items-center gap-2 py-1.5 text-start text-sm">
                  <span className="h-3 w-3 rounded-full" style={{ background: colorFor(element.confidenceScore) }} />
                  <span className="font-semibold">{element.type} — {Math.round(element.confidenceScore)}%</span>
                  <span className="text-muted">{element.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
