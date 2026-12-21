"use client";

import { useState } from "react";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";
import type { BoqLine } from "@/types/domain";
import { boqCategory, boqEmoji, formatQty } from "@/utils/boq";

export function ExportTab({ projectId, boq }: { projectId: string; boq: BoqLine[] }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const totals = new Map<string, { qty: number; emoji: string }>();
  for (const line of boq) {
    const category = boqCategory(line.description);
    const key = ["concrete", "blocks", "steel", "tiles"].includes(category) ? category : "other";
    const current = totals.get(key) ?? { qty: 0, emoji: boqEmoji(line.description) };
    totals.set(key, { qty: current.qty + line.quantity, emoji: current.emoji });
  }
  const unit = {
    concrete: locale === "he" ? 'מ"ק' : "m³",
    blocks: locale === "he" ? "יח'" : "pcs",
    steel: locale === "he" ? 'ק"ג' : "kg",
    tiles: locale === "he" ? 'מ"ר' : "m²",
  };
  const cards = [
    ["concrete", t("filterConcrete"), "#22d3ee"],
    ["blocks", t("filterBlocks"), "#fbbf24"],
    ["steel", t("filterSteel"), "#a78bfa"],
    ["tiles", t("filterTiles"), "#2ecc71"],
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
    <div className="space-y-4 p-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Action label={t("exportPdfShort")} icon="📄" color="bg-kam-accent" loading={busy === "pdf"} disabled={busy != null} onClick={() => void download("pdf")} />
        <Action label={t("exportExcel")} icon="📊" color="bg-kam-green-dark" loading={busy === "excel"} disabled={busy != null} onClick={() => void download("excel")} />
        <Action label={t("sendWhatsapp")} icon="💬" color="bg-kam-green" loading={busy === "wa"} disabled={busy != null} onClick={() => void whatsapp()} />
      </div>
      <p className="text-xs text-kam-muted">{t("exportHint")}</p>
      <section className="rounded-2xl border border-kam-accent/35 bg-kam-card p-4">
        <h2 className="text-base font-extrabold text-kam-bright">{t("totalSummary")}</h2>
        {cards.every(([key]) => !totals.get(key)) ? (
          <p className="mt-3 text-sm text-kam-secondary">{t("boqEmpty")}</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {cards.map(([key, label, color]) => {
              const stat = totals.get(key);
              if (!stat) return null;
              return (
                <div key={key} className="rounded-xl border bg-kam-elevated p-3 text-center" style={{ borderColor: `${color}59` }}>
                  <div>{stat.emoji}</div>
                  <p className="text-[10px] text-kam-muted">{label}</p>
                  <p className="text-lg font-extrabold" style={{ color }}>{formatQty(stat.qty)}</p>
                  <p className="text-[10px] text-kam-muted">{unit[key]}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Action({
  label,
  icon,
  color,
  loading,
  disabled,
  onClick,
}: {
  label: string;
  icon: string;
  color: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={`rounded-xl ${color} px-2 py-3 text-center text-xs font-bold text-white disabled:opacity-60`}>
      <div className="text-xl">{loading ? "…" : icon}</div>
      {label}
    </button>
  );
}
