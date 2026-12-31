import type { WorkTrade } from "@/lib/trades/work-trades";

export type ProjectTab = "overview" | "plans" | "rooms" | "model" | "elements" | "boq" | "engineering" | "reports";

export function tabFromSegment(segment?: string | null): ProjectTab {
  if (segment === "plans" || segment === "plan") return "plans";
  if (segment === "rooms") return "rooms";
  if (segment === "model" || segment === "3d") return "model";
  if (segment === "elements") return "elements";
  if (segment === "boq") return "boq";
  if (segment === "engineering") return "engineering";
  if (segment === "export" || segment === "reports") return "reports";
  return "overview";
}

export function tabIndexFromSegment(segment?: string | null): number {
  const tab = tabFromSegment(segment);
  return ["overview", "plans", "rooms", "model", "elements", "boq", "engineering", "reports"].indexOf(tab);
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
  trade: (id: string, trade: WorkTrade) => `/project/${id}/works/${trade}`,
} as const;
