"use client";

import { AlertTriangle, ChevronLeft, ChevronRight, FolderOpen } from "lucide-react";
import { useI18n } from "@/hooks/use-i18n";

export function EmptyState({
  title,
  hint,
  action,
}: {
  icon?: string;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-[40vh] place-items-center px-6 text-center">
      <div className="max-w-md space-y-3">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-primary">
          <FolderOpen size={28} />
        </div>
        <h2 className="text-lg font-bold">{title}</h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
        {action}
      </div>
    </div>
  );
}

export function ErrorState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="grid min-h-[40vh] place-items-center px-6 text-center">
      <div className="max-w-sm space-y-3">
        <AlertTriangle className="mx-auto text-destructive" />
        <p className="font-semibold text-destructive">{message}</p>
        {action}
      </div>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
    </div>
  );
}

export function ForwardChevron() {
  const { locale } = useI18n();
  const Icon = locale === "he" ? ChevronLeft : ChevronRight;
  return <Icon size={18} className="text-muted" />;
}

export function MockNotice() {
  const { t } = useI18n();
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {t("mockVisionNotice")}
    </p>
  );
}
