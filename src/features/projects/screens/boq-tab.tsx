"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, THead, Td, Th } from "@/components/ui/table";
import { useI18n } from "@/hooks/use-i18n";
import { explainBoqItem } from "@/lib/calculations/client/item-explain";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";
import type { BoqCategory, BoqLine, BoqResponse, Room, SortDir } from "@/types/domain";
import { boqCategory, formatQty } from "@/utils/boq";
import { floorLabel } from "@/lib/plans/floorDetect";

const filters: { id: BoqCategory; label: "filterAll" | "filterConcrete" | "filterBlocks" | "filterSteel" | "filterTiles" }[] = [
  { id: "all", label: "filterAll" },
  { id: "concrete", label: "filterConcrete" },
  { id: "blocks", label: "filterBlocks" },
  { id: "steel", label: "filterSteel" },
  { id: "tiles", label: "filterTiles" },
];

export function BoqTab({
  projectId,
  response,
  rooms,
  loading,
  calcRunning,
  onRefresh,
  onRecalculate,
  onExportPdf,
}: {
  projectId: string;
  response: BoqResponse | null;
  rooms: Room[];
  loading: boolean;
  calcRunning: boolean;
  onRefresh: () => void;
  onRecalculate: () => void;
  onExportPdf: () => void;
}) {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<BoqCategory>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"itemNo" | "description" | "quantity">("itemNo");
  const [dir, setDir] = useState<SortDir>("asc");
  const [selected, setSelected] = useState<BoqLine | null>(null);

  const items = useMemo(() => {
    const rows = (response?.boq ?? []).filter((line) => {
      if (filter !== "all" && boqCategory(line.description) !== filter) return false;
      if (search && !`${line.itemKey} ${line.description}`.toLowerCase().includes(search.toLowerCase())) return false;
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

  const grouped = useMemo(() => {
    const map = new Map<string, BoqLine[]>();
    for (const line of items) {
      const category = boqCategory(line.description);
      const list = map.get(category) ?? [];
      list.push(line);
      map.set(category, list);
    }
    return [...map.entries()];
  }, [items]);

  const grandTotal = items.reduce((sum, line) => sum + (line.total ?? 0), 0);
  const priced = items.some((line) => line.unitPrice != null);
  const floorTotals = useMemo(() => {
    const map = new Map<number, { area: number; rooms: number }>();
    for (const room of rooms) {
      const current = map.get(room.floorNo) ?? { area: 0, rooms: 0 };
      current.area += room.areaM2;
      current.rooms += 1;
      map.set(room.floorNo, current);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [rooms]);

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

  const explanation = selected
    ? explainBoqItem(selected, rooms, response?.breakdown ?? [], undefined, locale)
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button onClick={onRecalculate} disabled={calcRunning}>{t("recalculate")}</Button>
        <Button variant="outline" onClick={onExportPdf}>{t("exportPdfShort")}</Button>
        <Button variant="outline" onClick={onRefresh}>{t("tryAgain")}</Button>
      </div>
      {response && response.roomCount > 0 && (
        <p className="text-sm text-muted">{t("boqBasedOnRooms", { count: response.roomCount })}</p>
      )}
      {floorTotals.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("boqByFloor")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {floorTotals.map(([floorNo, item]) => (
              <p key={floorNo} className="text-sm">
                <span className="font-semibold">{floorLabel(floorNo)}</span>
                {" · "}
                {item.rooms} {t("rooms")} · {formatQty(item.area)} m²
              </p>
            ))}
          </CardContent>
        </Card>
      )}
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`rounded-full border px-3 py-1 text-xs font-bold ${filter === item.id ? "border-primary bg-blue-50 text-primary" : "border-border bg-white"}`}
          >
            {t(item.label)}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("colDescription")} aria-label={t("colDescription")} />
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
      {loading ? (
        <div className="grid place-items-center py-10"><div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-primary" /></div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">{t("boqEmpty")}</p>
      ) : (
        grouped.map(([category, lines]) => {
          const subtotal = lines.reduce((sum, line) => sum + (line.total ?? 0), 0);
          return (
            <Card key={category}>
              <CardHeader>
                <CardTitle>{categoryLabel(category, t)}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <THead>
                    <tr>
                      <Th>{t("category")}</Th>
                      <Th>{t("itemCode")}</Th>
                      <Th>{t("colDescription")}</Th>
                      <Th>{t("colUnit")}</Th>
                      <Th>{t("colQuantity")}</Th>
                      <Th>{t("unitPrice")}</Th>
                      <Th>{t("colTotal")}</Th>
                      <Th>{t("calcDetail")}</Th>
                    </tr>
                  </THead>
                  <tbody>
                    {lines.map((line) => (
                      <tr key={line.id} className="boq-row" data-item={line.itemKey}>
                        <Td>{categoryLabel(boqCategory(line.description), t)}</Td>
                        <Td className="font-mono text-xs">{line.itemKey}</Td>
                        <Td className="font-semibold">{line.description}</Td>
                        <Td>{line.unit}</Td>
                        <Td className="font-bold text-primary" data-qty={line.itemKey}>{formatQty(line.quantity)}</Td>
                        <Td>
                          <input
                            className="field w-24 py-1"
                            defaultValue={line.unitPrice ?? ""}
                            inputMode="decimal"
                            aria-label={`${t("colPrice")} ${line.description}`}
                            onBlur={(event) => void savePrice(line, event.target.value)}
                          />
                        </Td>
                        <Td>{line.total ?? "—"}</Td>
                        <Td>
                          <Button size="sm" variant="outline" onClick={() => setSelected(line)}>{t("calcDetail")}</Button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <p className="border-t border-border px-4 py-3 text-sm font-semibold">
                  {t("subtotal")}: {priced ? subtotal : t("noPrice")}
                </p>
              </CardContent>
            </Card>
          );
        })
      )}
      {items.length > 0 && (
        <Card className="p-4">
          <p className="text-lg font-bold">{t("grandTotal")}: {priced ? grandTotal : t("noPrice")}</p>
        </Card>
      )}
      {selected && explanation && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setSelected(null)}>
          <div className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-xl border border-border bg-white p-5" onClick={(event) => event.stopPropagation()} role="dialog">
            <p className="text-lg font-bold">{selected.description}</p>
            <p className="mt-1 text-sm text-muted">{t("itemCode")}: {selected.itemKey}</p>
            <p className="mt-4 text-sm font-bold">{t("formulaUsed")}</p>
            <p className="text-sm">{explanation.formula}</p>
            <p className="mt-4 text-sm font-bold">{t("inputData")}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {explanation.inputs.map((row) => (
                <li key={row.label}>{row.label}: {row.value}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm font-bold">{t("boqRoomBreakdown")}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {explanation.rooms.map((row, index) => (
                <li key={`${row.roomId}-${index}`}>{row.roomName}: {formatQty(row.quantity)} {row.unit}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm font-bold">{t("boqItemAccuracyTitle", { score: selected.accuracy.score })}</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {selected.accuracy.reasons.map((reason) => <li key={reason.code}>{reason.message}</li>)}
            </ul>
            <Button className="mt-4 w-full" onClick={() => setSelected(null)}>{t("boqItemAccuracyClose")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function categoryLabel(category: string, t: (key: "filterConcrete" | "filterBlocks" | "filterSteel" | "filterTiles" | "filterOther") => string) {
  if (category === "concrete") return t("filterConcrete");
  if (category === "blocks") return t("filterBlocks");
  if (category === "steel") return t("filterSteel");
  if (category === "tiles") return t("filterTiles");
  return t("filterOther");
}
