"use client";

import { create } from "zustand";

interface PromptOptions {
  title: string;
  label?: string;
  hint?: string;
  initialValue?: string;
  confirmLabel: string;
  cancelLabel: string;
  icon?: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  icon?: string;
}

interface AlertOptions {
  title: string;
  message: string;
  confirmLabel: string;
  icon?: string;
}

interface TwoFieldOptions {
  title: string;
  firstLabel: string;
  secondLabel: string;
  firstValue?: string;
  secondValue?: string;
  confirmLabel: string;
  cancelLabel: string;
}

type DialogRequest =
  | { kind: "confirm"; options: ConfirmOptions; resolve: (value: boolean) => void }
  | { kind: "prompt"; options: PromptOptions; resolve: (value: string | null) => void }
  | { kind: "alert"; options: AlertOptions; resolve: () => void }
  | {
      kind: "two";
      options: TwoFieldOptions;
      resolve: (value: { first: string; second: string } | null) => void;
    };

interface DialogState {
  current: DialogRequest | null;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
  alert: (options: AlertOptions) => Promise<void>;
  promptTwo: (options: TwoFieldOptions) => Promise<{ first: string; second: string } | null>;
  close: () => void;
}

export const useDialogStore = create<DialogState>((set, get) => ({
  current: null,
  confirm: (options) =>
    new Promise((resolve) => {
      set({ current: { kind: "confirm", options, resolve } });
    }),
  prompt: (options) =>
    new Promise((resolve) => {
      set({ current: { kind: "prompt", options, resolve } });
    }),
  alert: (options) =>
    new Promise((resolve) => {
      set({ current: { kind: "alert", options, resolve } });
    }),
  promptTwo: (options) =>
    new Promise((resolve) => {
      set({ current: { kind: "two", options, resolve } });
    }),
  close: () => {
    const current = get().current;
    if (!current) return;
    if (current.kind === "confirm") current.resolve(false);
    if (current.kind === "prompt") current.resolve(null);
    if (current.kind === "two") current.resolve(null);
    if (current.kind === "alert") current.resolve();
    set({ current: null });
  },
}));
