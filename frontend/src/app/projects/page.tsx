"use client";

import { ProjectListScreen } from "@/features/projects/screens/project-list-screen";
import { RequireAuth } from "@/layouts/require-auth";

export default function ProjectsPage() {
  return (
    <RequireAuth>
      <ProjectListScreen />
    </RequireAuth>
  );
}
