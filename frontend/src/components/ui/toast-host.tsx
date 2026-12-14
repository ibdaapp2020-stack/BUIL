"use client";

import { X } from "lucide-react";
import { useToastStore } from "@/store/toast-store";

const toneClass = {
  success: "border-kam-success/40 text-kam-success",
  error: "border-kam-error/50 text-kam-error",
  info: "border-kam-bright/40 text-kam-bright",
} as const;

export function ToastHost() {
  const items = useToastStore((state) => state.items);
  const dismiss = useToastStore((state) => state.dismiss);
  if (items.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-3">
      {items.map((item) => (
        <div
          key={item.id}
          className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border bg-kam-card/95 px-4 py-3 shadow-lg backdrop-blur ${toneClass[item.tone]}`}
          role="status"
        >
          <p className="flex-1 text-sm font-semibold text-kam-text">{item.message}</p>
          <button type="button" onClick={() => dismiss(item.id)} aria-label="Close">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function InlineAlert({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-kam-error/40 bg-kam-error/10 px-3 py-2 text-sm font-semibold text-kam-error">
      {message}
    </div>
  );
}
