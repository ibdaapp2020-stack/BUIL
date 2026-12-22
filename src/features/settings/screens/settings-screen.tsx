"use client";

import { Card } from "@/components/ui/card";
import { routes } from "@/config/routes";
import { useSettings } from "@/hooks/use-settings";
import { firebaseProjectId } from "@/lib/firebase/client";
import type { Lang } from "@/types/domain";

export function SettingsScreen() {
  const settings = useSettings();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{settings.t("settings")}</h1>
      <Card className="divide-y divide-border">
        <div className="px-4 py-4">
          <p className="font-bold">{settings.user?.name}</p>
          <p className="text-sm text-muted">{settings.user?.email}</p>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="font-semibold">{settings.t("language")}</p>
            <p className="text-sm text-muted">{settings.locale === "he" ? settings.t("languageHebrew") : settings.t("languageEnglish")}</p>
          </div>
          <select
            className="field w-36"
            value={settings.locale}
            aria-label={settings.t("language")}
            onChange={(event) => settings.setLocale(event.target.value as Lang)}
          >
            <option value="he">{settings.t("languageHebrew")}</option>
            <option value="en">{settings.t("languageEnglish")}</option>
          </select>
        </div>
        <button type="button" className="w-full px-4 py-4 text-start" onClick={() => void settings.subscription()}>
          <p className="font-semibold">{settings.t("subscription")}</p>
          <p className="text-sm text-muted">{settings.t("subscriptionHint")}</p>
        </button>
        {settings.user?.role === "admin" && (
          <button type="button" className="w-full px-4 py-4 text-start font-semibold" onClick={() => settings.router.push(routes.admin)}>
            {settings.t("admin")}
          </button>
        )}
        <button type="button" className="w-full px-4 py-4 text-start font-semibold" onClick={() => void settings.logout()}>
          {settings.t("logout")}
        </button>
        <div className="px-4 py-4 text-xs text-muted">
          {settings.mode === "mock"
            ? "Mock data"
            : settings.mode === "local"
              ? "Local test"
              : settings.mode === "firebase"
                ? `Firebase · ${firebaseProjectId() || "connected"}`
                : "Live"}{" "}
          · {settings.t("beta")}
        </div>
      </Card>
    </div>
  );
}
