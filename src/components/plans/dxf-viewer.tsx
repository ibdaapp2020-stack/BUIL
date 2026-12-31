"use client";

import { useMemo } from "react";
import { parseDxfDrawing } from "@/lib/plans/dxfAnalyze";

export function DxfDrawingView({ bytes, title }: { bytes: Uint8Array; title: string }) {
  const drawing = useMemo(() => {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    return parseDxfDrawing(text);
  }, [bytes]);

  const view = useMemo(() => {
    const points = drawing.polylines.flatMap((poly) => poly.points);
    if (points.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const point of points) {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }
    const pad = Math.max(maxX - minX, maxY - minY) * 0.06 || 1;
    return {
      minX: minX - pad,
      minY: minY - pad,
      width: maxX - minX + pad * 2,
      height: maxY - minY + pad * 2,
      maxY: maxY + pad,
    };
  }, [drawing]);

  if (!view) return null;

  return (
    <svg
      role="img"
      aria-label={title}
      viewBox={`${view.minX} ${-(view.maxY)} ${view.width} ${view.height}`}
      className="h-[480px] w-full bg-white"
    >
      {drawing.polylines.map((poly, index) => {
        const d = poly.points
          .map((point, pointIndex) => `${pointIndex === 0 ? "M" : "L"} ${point.x} ${-point.y}`)
          .join(" ");
        return (
          <path
            key={`poly-${index}`}
            d={poly.closed ? `${d} Z` : d}
            fill={poly.closed ? "rgba(37,99,235,0.08)" : "none"}
            stroke="#1e3a8a"
            strokeWidth={Math.max(view.width, view.height) / 400}
          />
        );
      })}
      {drawing.labels.map((label, index) => (
        <text
          key={`label-${index}`}
          x={label.x}
          y={-label.y}
          fontSize={Math.max(view.width, view.height) / 45}
          fill="#0f172a"
        >
          {label.text}
        </text>
      ))}
    </svg>
  );
}
