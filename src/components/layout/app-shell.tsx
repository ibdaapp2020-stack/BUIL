"use client";

import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  FileStack,
  FolderKanban,
  LogOut,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Settings,
  Shield,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { useAuthStore } from "@/store/auth-store";
import { cn } from "@/utils/cn";

const COLLAPSE_KEY = "kammut.sidebar.collapsed";

function readCollapsed() {
  return localStorage.getItem(COLLAPSE_KEY) === "1";
}

function subscribeCollapsed(onStoreChange: () => void) {
  window.addEventListener("kammut-sidebar", onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener("kammut-sidebar", onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function AppShell({
  children,
  crumbs,
}: {
  children: React.ReactNode;
  crumbs?: { href?: string; label: string }[];
}) {
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const nav = useMemo(
    () => [
      { href: routes.projects, label: t("projects"), icon: FolderKanban },
      { href: routes.plans, label: t("navPlans"), icon: FileStack },
      { href: routes.boq, label: t("navBoq"), icon: Calculator },
      { href: routes.settings, label: t("settings"), icon: Settings },
    ],
    [t],
  );

  function toggleCollapsed() {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "0" : "1");
    window.dispatchEvent(new Event("kammut-sidebar"));
  }

  async function logout() {
    await getRepository().logout();
    setUser(null);
    router.replace(routes.login);
  }

  const CollapseIcon = locale === "he" ? (collapsed ? PanelRightOpen : PanelRightClose) : collapsed ? ChevronRight : ChevronLeft;

  return (
    <div className="flex min-h-screen max-w-full overflow-x-hidden bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 z-40 flex-col bg-sidebar text-sidebar-foreground transition-all lg:static lg:flex",
          locale === "he" ? "right-0" : "left-0",
          collapsed ? "w-[76px]" : "w-64",
          mobileOpen ? "flex" : "hidden",
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-sm font-black text-white">K</div>
          {!collapsed && (
            <div>
              <p className="text-sm font-bold">{t("appTitle")}</p>
              <p className="text-[11px] text-sidebar-muted">{t("loginTagline")}</p>
            </div>
          )}
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold",
                  active ? "bg-white/10 text-white" : "text-sidebar-muted hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon size={18} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
          {user?.role === "admin" && (
            <Link
              href={routes.admin}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold",
                pathname.startsWith(routes.admin) ? "bg-white/10 text-white" : "text-sidebar-muted hover:bg-white/5 hover:text-white",
              )}
            >
              <Shield size={18} />
              {!collapsed && <span>{t("admin")}</span>}
            </Link>
          )}
        </nav>
        <button
          type="button"
          onClick={toggleCollapsed}
          className="m-3 hidden items-center gap-2 rounded-lg px-3 py-2 text-sm text-sidebar-muted hover:bg-white/5 lg:flex"
          aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
        >
          <CollapseIcon size={18} />
          {!collapsed && <span>{collapsed ? t("expandSidebar") : t("collapseSidebar")}</span>}
        </button>
      </aside>
      {mobileOpen && <button type="button" className="fixed inset-0 z-30 bg-black/40 lg:hidden" aria-label={t("menu")} onClick={() => setMobileOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-white px-4">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("menu")} onClick={() => setMobileOpen(true)}>
            <Menu size={18} />
          </Button>
          <form
            className="relative max-w-md flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              router.push(`${routes.projects}?q=${encodeURIComponent(query.trim())}`);
            }}
          >
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchProjects")}
              aria-label={t("search")}
              className="ps-9"
            />
          </form>
          <div className="relative ms-auto">
            <button
              type="button"
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-semibold"
              aria-label={t("userMenu")}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-blue-50 text-xs font-bold text-primary">
                {(user?.name ?? "U").slice(0, 1)}
              </span>
              <span className="hidden sm:inline">{user?.name}</span>
            </button>
            {menuOpen && (
              <div className="absolute end-0 mt-2 w-48 rounded-xl border border-border bg-white p-1 shadow-lg">
                <Link href={routes.settings} className="block rounded-lg px-3 py-2 text-sm hover:bg-slate-50" onClick={() => setMenuOpen(false)}>
                  {t("settings")}
                </Link>
                <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-50" onClick={() => void logout()}>
                  <LogOut size={14} />
                  {t("logout")}
                </button>
              </div>
            )}
          </div>
        </header>
        {crumbs && crumbs.length > 0 && (
          <nav className="flex flex-wrap items-center gap-2 px-4 pt-4 text-sm text-muted" aria-label="Breadcrumb">
            {crumbs.map((crumb, index) => (
              <span key={`${crumb.label}-${index}`} className="flex items-center gap-2">
                {index > 0 && <span>/</span>}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-primary">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-semibold text-foreground">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <main className="min-w-0 flex-1 overflow-x-hidden p-4 pb-32 lg:pb-6">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-white lg:hidden">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={cn("flex flex-col items-center gap-1 py-2 text-[11px] font-semibold", active ? "text-primary" : "text-muted")}>
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
