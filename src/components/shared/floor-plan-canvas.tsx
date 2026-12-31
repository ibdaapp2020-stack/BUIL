"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { calibratedScale, canvasDistanceM, metersPerCanvasUnit } from "@/lib/plans/takeoffMeasure";
import { CANVAS_SIZE, contentBounds, isHallway, layoutRooms, roomTypeOf, sceneRect } from "@/utils/floor-plan";
import { formatQty, roomColor } from "@/utils/boq";
import type { Room } from "@/types/domain";

type TakeoffTool = "select" | "measure" | "calibrate";

export function FloorPlanCanvas({
  rooms,
  hint,
  roomCountLabel,
  onRoomTap,
  takeoff,
}: {
  rooms: Room[];
  hint: string;
  roomCountLabel: string;
  onRoomTap: (roomId: string, name: string) => void;
  takeoff?: {
    selectLabel: string;
    measureLabel: string;
    calibrateLabel: string;
    measuredLabel: (value: string) => string;
    needSecondLabel: string;
    calibratePrompt: string;
    scaleLabel: (value: string) => string;
    onMeasured?: (meters: number) => void;
  };
}) {
  const layouts = useMemo(() => layoutRooms(rooms), [rooms]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 20, y: 20, scale: 0.4 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);
  const [tool, setTool] = useState<TakeoffTool>("select");
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [measureM, setMeasureM] = useState<number | null>(null);
  const [scaleOverride, setScaleOverride] = useState<number | null>(null);
  const metersPerUnit = scaleOverride ?? metersPerCanvasUnit(rooms);

  const fit = () => {
    const node = viewportRef.current;
    const bounds = contentBounds(layouts);
    if (!node || !bounds) return;
    const width = node.clientWidth;
    const height = node.clientHeight;
    const boundsWidth = bounds.right - bounds.left;
    const boundsHeight = bounds.bottom - bounds.top;
    const scale = Math.min(Math.max(Math.min(width / boundsWidth, height / boundsHeight), 0.2), 5);
    setView({
      scale,
      x: width / 2 - ((bounds.left + bounds.right) / 2) * scale,
      y: height / 2 - ((bounds.top + bounds.bottom) / 2) * scale,
    });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => fit(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layouts]);

  if (layouts.length === 0) return null;

  function scenePoint(event: React.PointerEvent<HTMLDivElement>) {
    const node = viewportRef.current;
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - view.x) / view.scale,
      y: (event.clientY - rect.top - view.y) / view.scale,
    };
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-primary">{roomCountLabel}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{hint}</span>
        {takeoff && (
          <>
            <ToolButton active={tool === "select"} label={takeoff.selectLabel} onClick={() => { setTool("select"); setPending(null); }} />
            <ToolButton active={tool === "measure"} label={takeoff.measureLabel} onClick={() => { setTool("measure"); setPending(null); }} />
            <ToolButton active={tool === "calibrate"} label={takeoff.calibrateLabel} onClick={() => { setTool("calibrate"); setPending(null); }} />
          </>
        )}
        <ZoomButton label="−" onClick={() => setView((current) => ({ ...current, scale: clamp(current.scale * 0.8) }))} />
        <ZoomButton label="⊡" onClick={fit} />
        <ZoomButton label="+" onClick={() => setView((current) => ({ ...current, scale: clamp(current.scale * 1.25) }))} />
      </div>
      {takeoff && (
        <div className="flex flex-wrap gap-3 border-b border-border px-3 py-1.5 text-[11px] text-muted">
          <span>{takeoff.scaleLabel(formatQty(metersPerUnit))}</span>
          {pending && <span>{takeoff.needSecondLabel}</span>}
          {measureM != null && <span className="font-bold text-primary">{takeoff.measuredLabel(formatQty(measureM))}</span>}
        </div>
      )}
      <div
        ref={viewportRef}
        className="relative h-[280px] touch-none overflow-hidden bg-slate-50 sm:h-[360px]"
        onWheel={(event) => {
          event.preventDefault();
          const factor = event.deltaY > 0 ? 0.92 : 1.08;
          setView((current) => ({ ...current, scale: clamp(current.scale * factor) }));
        }}
        onPointerDown={(event) => {
          (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, ox: view.x, oy: view.y, moved: false };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const dx = event.clientX - drag.current.x;
          const dy = event.clientY - drag.current.y;
          if (Math.hypot(dx, dy) > 6) drag.current.moved = true;
          setView((current) => ({ ...current, x: drag.current!.ox + dx, y: drag.current!.oy + dy }));
        }}
        onPointerUp={(event) => {
          const node = viewportRef.current;
          const snapshot = drag.current;
          drag.current = null;
          if (!node || !snapshot || snapshot.moved) return;
          const point = scenePoint(event);
          if (!point) return;
          if (takeoff && tool !== "select") {
            if (!pending) {
              setPending(point);
              return;
            }
            const pixel = Math.hypot(point.x - pending.x, point.y - pending.y);
            if (tool === "calibrate") {
              const typed = window.prompt(takeoff.calibratePrompt, "1");
              const real = Number(typed);
              if (Number.isFinite(real) && real > 0) {
                setScaleOverride(calibratedScale(pixel, real, metersPerUnit));
              }
            } else {
              const meters = canvasDistanceM(pending, point, metersPerUnit);
              setMeasureM(meters);
              takeoff.onMeasured?.(meters);
            }
            setPending(null);
            return;
          }
          for (const layout of [...layouts].reverse()) {
            const scene = sceneRect(layout.rect);
            if (point.x >= scene.left && point.x <= scene.right && point.y >= scene.top && point.y <= scene.bottom) {
              onRoomTap(layout.room.id, layout.room.name);
              break;
            }
          }
        }}
      >
        <div
          className="absolute left-0 top-0"
          style={{
            width: CANVAS_SIZE,
            height: CANVAS_SIZE,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            transformOrigin: "0 0",
            backgroundImage:
              "linear-gradient(to right, rgba(37,99,235,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.25) 1px, transparent 1px)",
            backgroundSize: "50px 50px",
            backgroundColor: "#f8fafc",
          }}
        >
          {layouts.map((layout) => {
            const scene = sceneRect(layout.rect);
            const hall = isHallway(layout.room);
            const mamad = Boolean(layout.room.isMamad) || /ממ"ד|ממד|mamad/i.test(layout.room.name);
            const color = roomColor(layout.room.name, roomTypeOf(layout.room));
            return (
              <div
                key={layout.room.id}
                className={`absolute overflow-hidden rounded-md px-1 text-center ${mamad ? "border-[3px]" : "border"}`}
                style={{
                  left: scene.left,
                  top: scene.top,
                  width: Math.max(12, scene.right - scene.left),
                  height: Math.max(12, scene.bottom - scene.top),
                  borderColor: mamad ? "#6b7280" : color,
                  background: hall ? "transparent" : mamad ? "#9ca3af55" : `${color}33`,
                }}
              >
                <div className="text-[11px] font-extrabold leading-tight text-slate-800">{layout.room.name}</div>
                {!hall && layout.room.areaM2 > 0 && (
                  <div className="text-[9px] font-semibold" style={{ color: mamad ? "#4b5563" : color }}>
                    {formatQty(layout.room.areaM2)}m²
                  </div>
                )}
                {mamad && <div className="text-[9px] font-bold text-slate-700">בטון</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ZoomButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="grid h-7 w-7 place-items-center rounded-md border border-border bg-white text-slate-600">
      {label}
    </button>
  );
}

function ToolButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border px-2 py-1 text-[11px] font-bold ${active ? "border-primary bg-blue-50 text-primary" : "border-border bg-white text-slate-600"}`}
    >
      {label}
    </button>
  );
}

function clamp(scale: number): number {
  return Math.min(5, Math.max(0.2, scale));
}
