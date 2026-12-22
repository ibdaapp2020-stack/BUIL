"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, Spinner } from "@/components/shared/chrome";
import { Card } from "@/components/ui/card";
import { Table, THead, Td, Th } from "@/components/ui/table";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import type { Plan, PlanFile, Project } from "@/types/domain";

interface PlanRow {
  project: Project;
  plan: Plan;
  file: PlanFile | null;
}

export function PlansIndexPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const projects = await getRepository().listProjects();
          const next: PlanRow[] = [];
          for (const project of projects) {
            const detail = await getRepository().getProject(project.id);
            for (const plan of detail.plans) {
              next.push({
                project,
                plan,
                file: detail.files.find((file) => file.id === plan.fileId) ?? null,
              });
            }
          }
          setRows(next);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        } finally {
          setLoading(false);
        }
      })();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} />;
  if (rows.length === 0) return <EmptyState title={t("noPlansYet")} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("allPlans")}</h1>
      <Card>
        <Table>
          <THead>
            <tr>
              <Th>{t("project")}</Th>
              <Th>{t("fileDetails")}</Th>
              <Th>{t("lastUpdated")}</Th>
              <Th>{t("actions")}</Th>
            </tr>
          </THead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.plan.id}>
                <Td className="font-semibold">{row.project.title}</Td>
                <Td>{row.file?.originalName ?? row.plan.id.slice(0, 8)}</Td>
                <Td>{new Date(row.plan.createdAt).toLocaleDateString()}</Td>
                <Td>
                  <Link className="font-semibold text-primary" href={routes.project(row.project.id, "plans")}>
                    {t("openProject")}
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
