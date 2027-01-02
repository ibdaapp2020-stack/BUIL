"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { routes, type ProjectTab } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";

const STEPS: { id: ProjectTab; label: "plansSection" | "stagesTab" | "rooms" | "model3d" | "boq" | "reports" }[] = [
  { id: "plans", label: "plansSection" },
  { id: "overview", label: "stagesTab" },
  { id: "rooms", label: "rooms" },
  { id: "model", label: "model3d" },
  { id: "boq", label: "boq" },
  { id: "reports", label: "reports" },
];

export function ProjectPath({
  projectId,
  tab,
}: {
  projectId: string;
  tab: ProjectTab;
}) {
  const { t } = useI18n();
  const index = Math.max(0, STEPS.findIndex((item) => item.id === tab));
  const prev = STEPS[index - 1];
  const next = STEPS[index + 1];

  return (
    <div className="space-y-3">
      <ol className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {STEPS.map((item, stepIndex) => {
          const active = item.id === tab;
          return (
            <li key={item.id}>
              <Link
                href={routes.project(projectId, item.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
                  active ? "border-primary bg-blue-50 text-primary" : "border-border bg-white text-muted hover:text-foreground"
                }`}
              >
                <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${active ? "bg-primary text-white" : "bg-slate-100"}`}>
                  {stepIndex + 1}
                </span>
                {t(item.label)}
              </Link>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap justify-between gap-2">
        {prev ? (
          <Button variant="outline" asChild>
            <Link href={routes.project(projectId, prev.id)}>{t("prevStep")}: {t(prev.label)}</Link>
          </Button>
        ) : (
          <span />
        )}
        {next ? (
          <Button asChild>
            <Link href={routes.project(projectId, next.id)}>{t("nextStep")}: {t(next.label)}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
