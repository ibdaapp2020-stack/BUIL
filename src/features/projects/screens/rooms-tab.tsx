"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FloorPlanCanvas } from "@/components/shared/floor-plan-canvas";
import { routes } from "@/config/routes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, THead, Td, Th } from "@/components/ui/table";
import { useI18n } from "@/hooks/use-i18n";
import type { Room, RoomUpdateInput } from "@/types/domain";
import { formatQty } from "@/utils/boq";
import { extractBbox } from "@/utils/floor-plan";
import { withWaste } from "@/lib/plans/takeoffMeasure";
import { floorLabel } from "@/lib/plans/floorDetect";
import { floorsOf } from "@/lib/plans/projectRooms";

export function RoomsTab({
  projectId,
  rooms,
  onSaveRoom,
  onRecalculate,
  calcRunning,
}: {
  projectId: string;
  rooms: Room[];
  onSaveRoom: (roomId: string, input: RoomUpdateInput) => void;
  onRecalculate: () => void;
  calcRunning: boolean;
}) {
  const { t } = useI18n();
  const floors = useMemo(() => floorsOf(rooms), [rooms]);
  const [floor, setFloor] = useState<number | "all">(floors[0] ?? "all");
  const visibleRooms = useMemo(
    () => (floor === "all" ? rooms : rooms.filter((room) => room.floorNo === floor)),
    [floor, rooms],
  );
  const [selectedId, setSelectedId] = useState<string | null>(visibleRooms[0]?.id ?? rooms[0]?.id ?? null);
  const selected = visibleRooms.find((room) => room.id === selectedId) ?? visibleRooms[0] ?? rooms[0] ?? null;
  const canvasRooms = useMemo(() => {
    const source = floor === "all" ? rooms.filter((room) => room.floorNo === (selected?.floorNo ?? floors[0])) : visibleRooms;
    return source.filter((room) => extractBbox(room));
  }, [floor, floors, rooms, selected?.floorNo, visibleRooms]);
  const withBbox = canvasRooms;
  const [draft, setDraft] = useState<RoomUpdateInput>({});

  function select(room: Room) {
    setSelectedId(room.id);
    setDraft({
      name: room.name,
      areaM2: room.areaM2,
      wallAreaM2: room.wallAreaM2,
      ceilingAreaM2: room.ceilingAreaM2,
      openingsAreaM2: room.openingsAreaM2,
      doorCount: room.doorCount,
      windowCount: room.windowCount,
      floorNo: room.floorNo,
    });
  }

  if (rooms.length === 0) {
    return <p className="text-sm text-muted">{t("noRoomsYet")}</p>;
  }

  const current = selected ?? visibleRooms[0] ?? rooms[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="rounded-lg border border-border bg-slate-50 px-3 py-2 text-sm text-muted">{t("canvasSchematic")}</p>
        <Button asChild variant="outline">
          <Link href={routes.project(projectId, "model")}>{t("openModel3d")}</Link>
        </Button>
      </div>
      {floors.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={floor === "all" ? "primary" : "outline"} onClick={() => setFloor("all")}>
            {t("allFloors")}
          </Button>
          {floors.map((item) => (
            <Button
              key={item}
              size="sm"
              variant={floor === item ? "primary" : "outline"}
              onClick={() => {
                setFloor(item);
                const first = rooms.find((room) => room.floorNo === item);
                if (first) select(first);
              }}
            >
              {floorLabel(item)}
            </Button>
          ))}
        </div>
      )}
      <div className="grid min-w-0 gap-4 xl:grid-cols-[240px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("rooms")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-2">
            {(floor === "all" ? floors : [floor]).map((floorNo) => (
              <div key={String(floorNo)} className="space-y-1">
                <p className="px-3 pt-1 text-xs font-bold text-muted">{floorLabel(floorNo)}</p>
                {rooms
                  .filter((room) => room.floorNo === floorNo)
                  .map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => select(room)}
                      className={`block w-full rounded-lg px-3 py-2 text-start text-sm ${current.id === room.id ? "bg-blue-50 font-bold text-primary" : "hover:bg-slate-50"}`}
                    >
                      {room.name}
                      {(room.isMamad || /ממ"ד|ממד|mamad/i.test(room.name)) && (
                        <span className="ms-2 text-[11px] font-semibold text-slate-500">{t("mamadConcreteNote")}</span>
                      )}
                    </button>
                  ))}
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="min-w-0 space-y-4">
          {withBbox.length > 0 && (
            <FloorPlanCanvas
              rooms={canvasRooms}
              hint={t("takeoffHint")}
              roomCountLabel={t("planRoomCount", { count: withBbox.length })}
              onRoomTap={(id) => {
                const room = visibleRooms.find((item) => item.id === id) ?? rooms.find((item) => item.id === id);
                if (room) select(room);
              }}
              takeoff={{
                selectLabel: t("takeoffSelect"),
                measureLabel: t("takeoffMeasure"),
                calibrateLabel: t("takeoffCalibrate"),
                measuredLabel: (value) => t("takeoffMeasured", { value }),
                needSecondLabel: t("takeoffNeedSecond"),
                calibratePrompt: t("takeoffCalibratePrompt"),
                scaleLabel: (value) => t("takeoffScale", { value }),
              }}
            />
          )}
          {current && (
            <Card>
              <CardHeader>
                <CardTitle>{t("takeoffTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm sm:grid-cols-3">
                <p><span className="text-muted">{t("takeoffRoomArea")}: </span><strong>{formatQty(current.areaM2)} m²</strong></p>
                <p><span className="text-muted">{t("takeoffWallArea")}: </span><strong>{formatQty(current.wallAreaM2)} m²</strong></p>
                <p><span className="text-muted">{t("takeoffWaste")}: </span><strong>{formatQty(withWaste(current.areaM2, 10))} m²</strong></p>
                <p className="sm:col-span-3 text-xs text-muted">{t("takeoffSource")}</p>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t("roomData")}</CardTitle>
              <Button variant="outline" disabled={calcRunning} onClick={onRecalculate}>
                {t("recalculate")}
              </Button>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Field label={t("roomName")} value={draft.name ?? current.name} onChange={(value) => setDraft((item) => ({ ...item, name: value }))} />
              <Field label={t("floor")} value={String(draft.floorNo ?? current.floorNo)} onChange={(value) => setDraft((item) => ({ ...item, floorNo: Number(value) }))} />
              <Field label={t("area")} value={String(draft.areaM2 ?? current.areaM2)} onChange={(value) => setDraft((item) => ({ ...item, areaM2: Number(value) }))} />
              <Field label={t("wallArea")} value={String(draft.wallAreaM2 ?? current.wallAreaM2)} onChange={(value) => setDraft((item) => ({ ...item, wallAreaM2: Number(value) }))} />
              <Field label={t("doors")} value={String(draft.doorCount ?? current.doorCount ?? "")} onChange={(value) => setDraft((item) => ({ ...item, doorCount: Number(value) }))} />
              <Field label={t("windows")} value={String(draft.windowCount ?? current.windowCount ?? "")} onChange={(value) => setDraft((item) => ({ ...item, windowCount: Number(value) }))} />
              <div className="sm:col-span-2">
                <Button onClick={() => onSaveRoom(current.id, { ...draft, name: draft.name ?? current.name })}>{t("saveRoom")}</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("dimensionsTable")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <THead>
                  <tr>
                    <Th>{t("roomName")}</Th>
                    <Th>{t("floor")}</Th>
                    <Th>{t("area")}</Th>
                    <Th>{t("wallArea")}</Th>
                    <Th>{t("doors")}</Th>
                    <Th>{t("windows")}</Th>
                  </tr>
                </THead>
                <tbody>
                  {visibleRooms.map((room) => (
                    <tr key={room.id}>
                      <Td>{room.name}</Td>
                      <Td>{floorLabel(room.floorNo)}</Td>
                      <Td>{formatQty(room.areaM2)}</Td>
                      <Td>{formatQty(room.wallAreaM2)}</Td>
                      <Td>{room.doorCount ?? "—"}</Td>
                      <Td>{room.windowCount ?? "—"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <Input className="mt-1" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
