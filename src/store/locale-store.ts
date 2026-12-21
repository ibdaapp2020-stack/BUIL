"use client";

import { create } from "zustand";
import type { Lang } from "@/types/domain";

interface LocaleState {
  locale: Lang;
  setLocale: (locale: Lang) => void;
  hydrate: () => void;
}

function applyLocale(locale: Lang): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "he" ? "rtl" : "ltr";
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: "he",
  setLocale: (locale) => {
    localStorage.setItem("app_locale", locale);
    applyLocale(locale);
    set({ locale });
  },
  hydrate: () => {
    const saved = localStorage.getItem("app_locale");
    const locale: Lang = saved === "en" ? "en" : "he";
    applyLocale(locale);
    set({ locale });
  },
}));
