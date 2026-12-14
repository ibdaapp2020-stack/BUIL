export function tabIndexFromSegment(segment?: string | null): number {
  if (segment === "boq") return 2;
  if (segment === "export") return 3;
  return 0;
}

export const routes = {
  login: "/",
  projects: "/projects",
  settings: "/settings",
  admin: "/admin",
  project: (id: string, tab?: "boq" | "export") =>
    tab ? `/project/${id}/${tab}` : `/project/${id}`,
} as const;
