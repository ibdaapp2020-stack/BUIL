"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";
import type { BoqCategory, BoqLine, BoqResponse, SortDir } from "@/types/domain";
import { boqCategory, boqEmoji, formatQty } from "@/utils/boq";

const filters: { id: BoqCategory; label: "filterAll" | "filterConcrete" | "filterBlocks" | "filterSteel" | "filterTiles"; icon: string }[] = [
  { id: "all", label: "filterAll", icon: "📂" },
  { id: "concrete", label: "filterConcrete", icon: "🏗️" },
  { id: "blocks", label: "filterBlocks", icon: "🧱" },
  { id: "steel", label: "filterSteel", icon: "⚙️" },
  { id: "tiles", label: "filterTiles", icon: "🔳" },
];

export function BoqTab({
  projectId,
  response,
  loading,
  onRefresh,
}: {
  projectId: string;
  response: BoqResponse | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<BoqCategory>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"itemNo" | "description" | "quantity">("itemNo");
  const [dir, setDir] = useState<SortDir>("asc");
  const [open, setOpen] = useState(false);
  const [showRooms, setShowRooms] = useState(false);
  const [selected, setSelected] = useState<BoqLine | null>(null);

  const items = useMemo(() => {
    const rows = (response?.boq ?? []).filter((line) => {
      if (filter !== "all" && boqCategory(line.description) !== filter) return false;
      if (search && !line.description.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
    const factor = dir === "desc" ? -1 : 1;
    return [...rows].sort((a, b) => {
      const left = sort === "quantity" ? a.quantity : sort === "description" ? a.description : a.itemNo;
      const right = sort === "quantity" ? b.quantity : sort === "description" ? b.description : b.itemNo;
      if (typeof left === "number" && typeof right === "number") return (left - right) * factor;
      return String(left).localeCompare(String(right)) * factor;
    });
  }, [dir, filter, response?.boq, search, sort]);

  const byRoom = useMemo(() => {
    const map = new Map<string, BoqResponse["breakdown"]>();
    for (const line of response?.breakdown ?? []) {
      const list = map.get(line.roomName) ?? [];
      list.push(line);
      map.set(line.roomName, list);
    }
    return [...map.entries()];
  }, [response?.breakdown]);

  async function savePrice(line: BoqLine, raw: string) {
    if (raw.trim() === "") return;
    const unitPrice = Number(raw);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return;
    try {
      await getRepository().updateBoqPrices(projectId, [{ id: line.id, unitPrice }]);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="flex min-h-[60vh] flex-col">
      {response && response.roomCount > 0 && (
        <div className="mx-4 mt-3 rounded-xl border border-kam-accent/35 bg-kam-accent/10 px-3 py-2 text-xs text-kam-secondary">
          🧮 {t("boqBasedOnRooms", { count: response.roomCount })}
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto px-4 py-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${filter === item.id ? "border-kam-accent bg-kam-accent/20 text-kam-bright" : "border-kam-border bg-kam-card"}`}
          >
            {item.icon} {t(item.label)}
          </button>
        ))}
      </div>
      <div className="grid gap-2 px-4 sm:grid-cols-[1fr_auto_auto]">
        <input className="field" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("colDescription")} aria-label={t("colDescription")} />
        <select className="field" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
          <option value="itemNo">{t("colNo")}</option>
          <option value="description">{t("colDescription")}</option>
          <option value="quantity">{t("colQuantity")}</option>
        </select>
        <select className="field" value={dir} onChange={(event) => setDir(event.target.value as SortDir)}>
          <option value="asc">↑</option>
          <option value="desc">↓</option>
        </select>
      </div>
      <div className="grid grid-cols-[1fr_4rem_2.5rem_3rem] px-4 py-1 text-[11px] font-semibold text-kam-muted">
        <span>{t("colDescription")}</span>
        <span className="text-center">{t("colQuantity")}</span>
        <span className="text-center">{t("colUnit")}</span>
        <span className="text-end">{t("colAccuracy")}</span>
      </div>
      <div className="flex-1 px-4 pb-6">
        {loading ? (
          <div className="grid place-items-center py-10"><div className="h-7 w-7 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" /></div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-kam-secondary">{t("boqEmpty")}</p>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-end">
              <button type="button" className="text-xs font-bold text-kam-bright" onClick={() => setOpen((value) => !value)}>
                {t("colPrice")}
              </button>
            </div>
            {items.map((line) => {
              const score = line.accuracy.score;
              const color = score >= 85 ? "#34d399" : score >= 70 ? "#4a9eff" : "#fbbf24";
              return (
                <div key={line.id} className={`rounded-xl border bg-kam-card ${score < 70 ? "border-kam-warning/60" : "border-kam-border"}`}>
                  <button type="button" onClick={() => setSelected(line)} className="grid w-full grid-cols-[1fr_4rem_2.5rem_3rem] items-center px-3 py-3 text-start">
                    <span className="text-sm font-semibold">{boqEmoji(line.description)} {line.description}</span>
                    <span className="text-center text-base font-extrabold text-kam-bright">{formatQty(line.quantity)}</span>
                    <span className="text-center text-xs text-kam-muted">{line.unit}</span>
                    <span className="text-end text-xs font-bold" style={{ color }}>{score}%</span>
                  </button>
                  {open && (
                    <label className="flex items-center gap-2 px-3 pb-3 text-xs text-kam-muted">
                      {t("colPrice")}
                      <input
                        className="field w-28 py-1"
                        defaultValue={line.unitPrice ?? ""}
                        inputMode="decimal"
                        onBlur={(event) => void savePrice(line, event.target.value)}
                      />
                      <span>{t("colTotal")}: {line.total ?? "—"}</span>
                    </label>
                  )}
                </div>
              );
            })}
            {byRoom.length > 0 && (
              <div>
                <button type="button" onClick={() => setShowRooms((value) => !value)} className="flex w-full items-center justify-between rounded-xl border border-kam-border bg-kam-elevated px-3 py-3 text-sm font-bold">
                  {t("boqRoomBreakdown")}
                  <span>{showRooms ? "▴" : "▾"}</span>
                </button>
                {showRooms && byRoom.map(([room, lines]) => (
                  <div key={room} className="mt-2 rounded-xl border border-kam-border bg-kam-card p-3">
                    <p className="mb-2 text-sm font-extrabold text-kam-bright">🏠 {room}</p>
                    {lines.map((line, index) => (
                      <div key={`${line.itemKey}-${index}`} className="flex justify-between gap-2 py-0.5 text-xs">
                        <span>{line.description}</span>
                        <span className="font-semibold">{formatQty(line.quantity)} {line.unit}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
            <Button variant="outline" onClick={onRefresh}>{t("tryAgain")}</Button>
          </div>
        )}
      </div>
      {selected && (
        <div className="fixed inset-0 z-50 grid items-end bg-black/50 sm:place-items-center" onClick={() => setSelected(null)}>
          <div className="max-h-[80vh] w-full overflow-auto rounded-t-3xl border border-kam-border bg-kam-elevated p-5 sm:max-w-lg sm:rounded-3xl" onClick={(event) => event.stopPropagation()} role="dialog">
            <p className="text-lg font-extrabold">{boqEmoji(selected.description)} {selected.description}</p>
            <p className="mt-1 font-bold text-kam-bright">{t("boqItemAccuracyTitle", { score: selected.accuracy.score })}</p>
            <p className="mt-4 text-sm font-bold">{t("boqItemAccuracyWhy")}</p>
            <ul className="mt-2 space-y-2 text-sm text-kam-secondary">
              {selected.accuracy.reasons.length === 0 ? (
                <li>{selected.accuracy.score >= 85 ? t("boqAccuracyHigh") : selected.accuracy.score >= 70 ? t("boqAccuracyMedium") : t("boqAccuracyLow")}</li>
              ) : selected.accuracy.reasons.map((reason) => <li key={reason.code}>{reason.message}</li>)}
            </ul>
            <Button className="mt-4 w-full" onClick={() => setSelected(null)}>{t("boqItemAccuracyClose")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
