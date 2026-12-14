"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CANVAS_SIZE, contentBounds, isHallway, layoutRooms, roomTypeOf, sceneRect } from "@/utils/floor-plan";
import { formatQty, roomColor } from "@/utils/boq";
import type { Room } from "@/types/domain";

export function FloorPlanCanvas({
  rooms,
  hint,
  roomCountLabel,
  onRoomTap,
}: {
  rooms: Room[];
  hint: string;
  roomCountLabel: string;
  onRoomTap: (roomId: string, name: string) => void;
}) {
  const layouts = useMemo(() => layoutRooms(rooms), [rooms]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 20, y: 20, scale: 0.4 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);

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
    // Fit again when the room set changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layouts]);

  if (layouts.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-kam-border bg-kam-elevated shadow-[0_8px_24px_rgba(0,122,255,0.08)]">
      <div className="flex items-center gap-2 border-b border-kam-border/60 bg-kam-card/80 px-2 py-1.5">
        <span className="rounded-lg bg-kam-accent/15 px-2 py-0.5 text-[11px] font-bold text-kam-bright">
          {roomCountLabel}
        </span>
        <span className="min-w-0 flex-1 truncate text-[10px] text-kam-muted">{hint}</span>
        <ZoomButton label="−" onClick={() => setView((current) => ({ ...current, scale: clamp(current.scale * 0.8) }))} />
        <ZoomButton label="⊡" onClick={fit} />
        <ZoomButton label="+" onClick={() => setView((current) => ({ ...current, scale: clamp(current.scale * 1.25) }))} />
      </div>
      <div
        ref={viewportRef}
        className="relative h-[280px] touch-none overflow-hidden sm:h-[360px]"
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
          const rect = node.getBoundingClientRect();
          const sceneX = (event.clientX - rect.left - view.x) / view.scale;
          const sceneY = (event.clientY - rect.top - view.y) / view.scale;
          for (const layout of [...layouts].reverse()) {
            const scene = sceneRect(layout.rect);
            if (sceneX >= scene.left && sceneX <= scene.right && sceneY >= scene.top && sceneY <= scene.bottom) {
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
              "linear-gradient(to right, rgba(0,122,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,58,95,0.45) 1px, transparent 1px)",
            backgroundSize: "50px 50px",
            backgroundColor: "#0e1a2e",
          }}
        >
          {layouts.map((layout) => {
            const scene = sceneRect(layout.rect);
            const hall = isHallway(layout.room);
            const color = roomColor(layout.room.name, roomTypeOf(layout.room));
            return (
              <div
                key={layout.room.id}
                className="absolute overflow-hidden rounded-md border px-1 text-center"
                style={{
                  left: scene.left,
                  top: scene.top,
                  width: Math.max(12, scene.right - scene.left),
                  height: Math.max(12, scene.bottom - scene.top),
                  borderColor: color,
                  background: hall ? "transparent" : `${color}55`,
                }}
              >
                <div className="text-[11px] font-extrabold leading-tight">{layout.room.name}</div>
                {!hall && layout.room.areaM2 > 0 && (
                  <div className="text-[9px] font-semibold" style={{ color }}>
                    {formatQty(layout.room.areaM2)}m²
                  </div>
                )}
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
    <button type="button" onClick={onClick} className="grid h-7 w-7 place-items-center rounded-lg bg-kam-surface text-kam-secondary">
      {label}
    </button>
  );
}

function clamp(scale: number): number {
  return Math.min(5, Math.max(0.2, scale));
}
