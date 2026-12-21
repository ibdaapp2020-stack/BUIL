"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { useDialogStore } from "@/store/dialog-store";
import { toast } from "@/store/toast-store";
import type { PlanElement } from "@/types/domain";

function colorFor(score: number): string {
  if (score >= 90) return "#22c55e";
  if (score >= 70) return "#fbbf24";
  return "#ef4444";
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
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-2 text-center">
        <p className="text-sm text-kam-error">{error}</p>
        <Button variant="outline" onClick={() => void load()}>{t("tryAgain")}</Button>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">{t("validateElements")}</h3>
        <button type="button" className="text-sm font-bold text-kam-bright" onClick={() => void batch()}>
          {t("confirmBatch")}
        </button>
      </div>
      <div className="relative h-[220px] overflow-hidden rounded-xl border border-kam-border bg-kam-elevated">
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
              aria-label={element.type}
              onClick={() => void confirm(element)}
              className="absolute border-2"
              style={{ left, top, width, height, background: `${color}59`, borderColor: color }}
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
              <span className="text-kam-muted">{element.status}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
