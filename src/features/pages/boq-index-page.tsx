"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, Spinner } from "@/components/shared/chrome";
import { Card } from "@/components/ui/card";
import { Table, THead, Td, Th } from "@/components/ui/table";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import type { Project } from "@/types/domain";

interface BoqRow {
  project: Project;
  itemCount: number;
}

export function BoqIndexPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<BoqRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const projects = await getRepository().listProjects();
          const next: BoqRow[] = [];
          for (const project of projects) {
            const boq = await getRepository().getBoq(project.id, { lang: locale });
            next.push({ project, itemCount: boq.boq.length });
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
  }, [locale]);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} />;
  if (rows.length === 0) return <EmptyState title={t("noProjectsYet")} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("allBoqs")}</h1>
      <Card>
        <Table>
          <THead>
            <tr>
              <Th>{t("project")}</Th>
              <Th>{t("projectAddress")}</Th>
              <Th>{t("boq")}</Th>
              <Th>{t("actions")}</Th>
            </tr>
          </THead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.project.id}>
                <Td className="font-semibold">{row.project.title}</Td>
                <Td>{row.project.address || t("noAddress")}</Td>
                <Td>{t("itemsCount", { count: row.itemCount })}</Td>
                <Td>
                  <Link className="font-semibold text-primary" href={routes.project(row.project.id, "boq")}>
                    {t("openBoq")}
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
