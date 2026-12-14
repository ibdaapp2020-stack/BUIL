"use client";

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";

export function AppHeader({
  compact = false,
  showBack = false,
  subtitle,
  meta,
  onBack,
  trailing,
}: {
  compact?: boolean;
  showBack?: boolean;
  subtitle?: string | null;
  meta?: string | null;
  onBack?: () => void;
  trailing?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const BackIcon = locale === "he" ? ArrowRight : ArrowLeft;
  return (
    <header className="flex items-center gap-1 border-b border-kam-border/50 px-2 py-2">
      {showBack ? (
        <button
          type="button"
          onClick={onBack}
          className="grid h-9 w-9 place-items-center rounded-xl text-kam-secondary hover:bg-white/5"
          aria-label="Back"
        >
          <BackIcon size={18} />
        </button>
      ) : (
        <span className="w-1" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-extrabold">
          <span>{t("brandKammut")}</span> <span className="text-kam-bright">{t("brandAi")}</span>
        </p>
        {!compact && subtitle && <p className="truncate text-xs font-semibold text-kam-secondary">{subtitle}</p>}
        {!compact && meta && <p className="truncate text-[11px] text-kam-muted">{meta}</p>}
      </div>
      {trailing}
    </header>
  );
}

export function TabBar({
  tabs,
  index,
  onChange,
}: {
  tabs: { label: string; icon: string }[];
  index: number;
  onChange: (index: number) => void;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-kam-border/40 px-2 py-2">
      {tabs.map((tab, tabIndex) => {
        const active = tabIndex === index;
        return (
          <button
            key={tab.label}
            type="button"
            onClick={() => onChange(tabIndex)}
            className={`shrink-0 rounded-full px-3 py-2 text-sm font-bold ${
              active ? "bg-kam-accent/20 text-kam-bright" : "text-kam-muted hover:bg-white/5"
            }`}
          >
            <span className="me-1">{tab.icon}</span>
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon: string;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-[50vh] place-items-center px-6 text-center">
      <div className="max-w-sm space-y-3">
        <div className="text-5xl">{icon}</div>
        <h2 className="text-lg font-bold">{title}</h2>
        {hint && <p className="text-sm text-kam-secondary">{hint}</p>}
        {action}
      </div>
    </div>
  );
}

export function ErrorState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="grid min-h-[50vh] place-items-center px-6 text-center">
      <div className="max-w-sm space-y-3">
        <div className="text-4xl">⚠️</div>
        <p className="font-semibold text-kam-error">{message}</p>
        {action}
      </div>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" />
    </div>
  );
}

export function ForwardChevron() {
  const { locale } = useI18n();
  const Icon = locale === "he" ? ChevronLeft : ChevronRight;
  return <Icon size={18} className="text-kam-muted" />;
}
