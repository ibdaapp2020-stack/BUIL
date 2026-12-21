"use client";

import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/shared/chrome";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { repositoryMode, getRepository } from "@/services";
import { useAuthStore } from "@/store/auth-store";
import { useDialogStore } from "@/store/dialog-store";
import { useLocaleStore } from "@/store/locale-store";
import type { Lang } from "@/types/domain";

export function SettingsScreen() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const alert = useDialogStore((state) => state.alert);

  async function logout() {
    await getRepository().logout();
    setUser(null);
    router.replace(routes.login);
  }

  async function subscription() {
    try {
      const data = await getRepository().getSubscription();
      await alert({
        title: t("subscription"),
        message: data ? `${data.tier} · ${data.status}${data.currentPeriodEnd ? ` · ${data.currentPeriodEnd}` : ""}` : t("subscriptionHint"),
        confirmLabel: t("ok"),
        icon: "💳",
      });
    } catch (err) {
      await alert({
        title: t("subscription"),
        message: err instanceof Error ? err.message : String(err),
        confirmLabel: t("ok"),
      });
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl">
      <AppHeader showBack onBack={() => router.push(routes.projects)} subtitle={t("settings")} />
      <ul className="divide-y divide-kam-border/60">
        <li className="px-4 py-4">
          <p className="font-bold">{user?.name}</p>
          <p className="text-sm text-kam-muted">{user?.email}</p>
        </li>
        <li className="flex items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="font-semibold">{t("language")}</p>
            <p className="text-sm text-kam-muted">{locale === "he" ? t("languageHebrew") : t("languageEnglish")}</p>
          </div>
          <select
            className="field w-36"
            value={locale}
            aria-label={t("language")}
            onChange={(event) => setLocale(event.target.value as Lang)}
          >
            <option value="he">{t("languageHebrew")}</option>
            <option value="en">{t("languageEnglish")}</option>
          </select>
        </li>
        <li>
          <button type="button" className="w-full px-4 py-4 text-start" onClick={() => void subscription()}>
            <p className="font-semibold">{t("subscription")}</p>
            <p className="text-sm text-kam-muted">{t("subscriptionHint")}</p>
          </button>
        </li>
        {user?.role === "admin" && (
          <li>
            <button type="button" className="w-full px-4 py-4 text-start font-semibold" onClick={() => router.push(routes.admin)}>
              {t("admin")}
            </button>
          </li>
        )}
        <li>
          <button type="button" className="w-full px-4 py-4 text-start font-semibold" onClick={() => void logout()}>
            {t("logout")}
          </button>
        </li>
        <li className="px-4 py-4 text-xs text-kam-muted">
          {repositoryMode() === "mock" ? "Mock data" : repositoryMode() === "local" ? "Local test" : "Live"} · {t("beta")}
        </li>
      </ul>
    </div>
  );
}
