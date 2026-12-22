"use client";

import { FileSpreadsheet, FileText, MessageCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";
import type { BoqLine } from "@/types/domain";
import { boqCategory, formatQty } from "@/utils/boq";

export function ExportTab({ projectId, boq }: { projectId: string; boq: BoqLine[] }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const totals = new Map<string, { qty: number }>();
  for (const line of boq) {
    const category = boqCategory(line.description);
    const key = ["concrete", "blocks", "steel", "tiles"].includes(category) ? category : "other";
    const current = totals.get(key) ?? { qty: 0 };
    totals.set(key, { qty: current.qty + line.quantity });
  }
  const unit = {
    concrete: locale === "he" ? 'מ"ק' : "m³",
    blocks: locale === "he" ? "יח'" : "pcs",
    steel: locale === "he" ? 'ק"ג' : "kg",
    tiles: locale === "he" ? 'מ"ר' : "m²",
  };
  const cards = [
    ["concrete", t("filterConcrete")],
    ["blocks", t("filterBlocks")],
    ["steel", t("filterSteel")],
    ["tiles", t("filterTiles")],
  ] as const;

  async function download(type: "pdf" | "excel") {
    setBusy(type);
    try {
      const file = await getRepository().downloadExport(projectId, type, locale);
      const blob = new Blob([Uint8Array.from(file.bytes)], {
        type: type === "excel" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(t("exportSaved", { filename: file.filename }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  async function whatsapp() {
    setBusy("wa");
    try {
      const file = await getRepository().downloadExport(projectId, "pdf", locale);
      const blob = new Blob([Uint8Array.from(file.bytes)], { type: "application/pdf" });
      const shareFile = new File([blob], file.filename, { type: "application/pdf" });
      const text = t("whatsAppShareText");
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [shareFile] })) {
        await navigator.share({ files: [shareFile], text, title: t("boq") });
      } else {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.filename;
        anchor.click();
        URL.revokeObjectURL(url);
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      }
      toast.success(t("exportSaved", { filename: file.filename }));
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Button disabled={busy != null} onClick={() => void download("pdf")}>
          <FileText size={16} />
          {busy === "pdf" ? "…" : t("exportPdfShort")}
        </Button>
        <Button variant="green" disabled={busy != null} onClick={() => void download("excel")}>
          <FileSpreadsheet size={16} />
          {busy === "excel" ? "…" : t("exportExcel")}
        </Button>
        <Button variant="whatsapp" disabled={busy != null} onClick={() => void whatsapp()}>
          <MessageCircle size={16} />
          {busy === "wa" ? "…" : t("sendWhatsapp")}
        </Button>
      </div>
      <p className="text-sm text-muted">{t("exportHint")}</p>
      <Card>
        <CardHeader>
          <CardTitle>{t("totalSummary")}</CardTitle>
        </CardHeader>
        <CardContent>
          {cards.every(([key]) => !totals.get(key)) ? (
            <p className="text-sm text-muted">{t("boqEmpty")}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {cards.map(([key, label]) => {
                const stat = totals.get(key);
                if (!stat) return null;
                return (
                  <div key={key} className="rounded-lg border border-border p-3 text-center">
                    <p className="text-xs text-muted">{label}</p>
                    <p className="text-lg font-bold">{formatQty(stat.qty)}</p>
                    <p className="text-xs text-muted">{unit[key]}</p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
