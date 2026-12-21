"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { Spinner } from "@/components/shared/chrome";
import { ProjectShellScreen } from "@/features/projects/screens/project-shell-screen";
import { RequireAuth } from "@/layouts/require-auth";

export function ProjectRoute({ initialTab }: { initialTab: number }) {
  return (
    <Suspense fallback={<Spinner />}>
      <ProjectRouteInner initialTab={initialTab} />
    </Suspense>
  );
}

function ProjectRouteInner({ initialTab }: { initialTab: number }) {
  const params = useParams<{ id: string }>();
  if (!params.id) return null;
  return (
    <RequireAuth>
      <ProjectShellScreen projectId={params.id} initialTab={initialTab} />
    </RequireAuth>
  );
}
