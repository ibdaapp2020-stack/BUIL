export type ProjectTab = "overview" | "plans" | "rooms" | "elements" | "boq" | "reports";

export function tabFromSegment(segment?: string | null): ProjectTab {
  if (segment === "plans" || segment === "plan") return "plans";
  if (segment === "rooms") return "rooms";
  if (segment === "elements") return "elements";
  if (segment === "boq") return "boq";
  if (segment === "export" || segment === "reports") return "reports";
  return "overview";
}

export function tabIndexFromSegment(segment?: string | null): number {
  const tab = tabFromSegment(segment);
  return ["overview", "plans", "rooms", "elements", "boq", "reports"].indexOf(tab);
}

export const routes = {
  login: "/",
  projects: "/projects",
  plans: "/plans",
  boq: "/boq",
  settings: "/settings",
  admin: "/admin",
  project: (id: string, tab?: ProjectTab | "export") => {
    if (!tab || tab === "overview") return `/project/${id}`;
    if (tab === "export" || tab === "reports") return `/project/${id}/reports`;
    return `/project/${id}/${tab}`;
  },
} as const;
