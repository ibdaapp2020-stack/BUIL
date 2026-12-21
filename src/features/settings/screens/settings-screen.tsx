"use client";

import { AppHeader } from "@/components/shared/chrome";
import { routes } from "@/config/routes";
import { useSettings } from "@/hooks/use-settings";
import type { Lang } from "@/types/domain";

export function SettingsScreen() {
  const settings = useSettings();

  return (
    <div className="mx-auto min-h-screen max-w-3xl">
      <AppHeader showBack onBack={() => settings.router.push(routes.projects)} subtitle={settings.t("settings")} />
      <ul className="divide-y divide-kam-border/60">
        <li className="px-4 py-4">
          <p className="font-bold">{settings.user?.name}</p>
          <p className="text-sm text-kam-muted">{settings.user?.email}</p>
        </li>
        <li className="flex items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="font-semibold">{settings.t("language")}</p>
            <p className="text-sm text-kam-muted">{settings.locale === "he" ? settings.t("languageHebrew") : settings.t("languageEnglish")}</p>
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
        </li>
        <li>
          <button type="button" className="w-full px-4 py-4 text-start" onClick={() => void settings.subscription()}>
            <p className="font-semibold">{settings.t("subscription")}</p>
            <p className="text-sm text-kam-muted">{settings.t("subscriptionHint")}</p>
          </button>
        </li>
        {settings.user?.role === "admin" && (
          <li>
            <button type="button" className="w-full px-4 py-4 text-start font-semibold" onClick={() => settings.router.push(routes.admin)}>
              {settings.t("admin")}
            </button>
          </li>
        )}
        <li>
          <button type="button" className="w-full px-4 py-4 text-start font-semibold" onClick={() => void settings.logout()}>
            {settings.t("logout")}
          </button>
        </li>
        <li className="px-4 py-4 text-xs text-kam-muted">
          {settings.mode === "mock" ? "Mock data" : settings.mode === "local" ? "Local test" : "Live"} · {settings.t("beta")}
        </li>
      </ul>
    </div>
  );
}
