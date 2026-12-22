"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { routes } from "@/config/routes";
import { useAuthStore } from "@/store/auth-store";

export function RequireAuth({
  children,
  admin = false,
  crumbs,
}: {
  children: React.ReactNode;
  admin?: boolean;
  crumbs?: { href?: string; label: string }[];
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const ready = useAuthStore((state) => state.ready);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(routes.login);
    else if (admin && user.role !== "admin") router.replace(routes.projects);
  }, [admin, ready, router, user]);

  if (!ready || !user || (admin && user.role !== "admin")) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  return <AppShell crumbs={crumbs}>{children}</AppShell>;
}
