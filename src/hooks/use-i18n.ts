"use client";

import { useCallback } from "react";
import en from "@/locales/en.json";
import he from "@/locales/he.json";
import { useLocaleStore } from "@/store/locale-store";

export type MessageKey = keyof typeof en;

const dictionaries: Record<"he" | "en", Record<string, string>> = { he, en };

export function useI18n() {
  const locale = useLocaleStore((state) => state.locale);
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      let text = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value));
        }
      }
      return text;
    },
    [locale],
  );
  return {
    t,
    locale,
    dir: locale === "he" ? ("rtl" as const) : ("ltr" as const),
  };
}
