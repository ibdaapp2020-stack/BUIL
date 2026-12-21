"use client";

import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository, repositoryMode } from "@/repositories";
import { useAuthStore } from "@/store/auth-store";
import { useDialogStore } from "@/store/dialog-store";
import { useLocaleStore } from "@/store/locale-store";

export function useSettings() {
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

  return { t, locale, router, user, setLocale, logout, subscription, mode: repositoryMode() };
}
