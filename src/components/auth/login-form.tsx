"use client";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/toast-host";
import type { useLogin } from "@/hooks/use-login";

type LoginState = ReturnType<typeof useLogin>;

export function LoginForm({
  t,
  registerMode,
  setRegisterMode,
  error,
  form,
  submit,
}: Pick<LoginState, "t" | "registerMode" | "setRegisterMode" | "error" | "form" | "submit">) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 text-center">
          <div className="text-5xl">🏛️</div>
          <h1 className="mt-2 text-2xl font-extrabold">{t("appTitle")}</h1>
          <p className="text-sm text-kam-secondary">{t("loginTagline")}</p>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-kam-border bg-kam-card p-5">
          <h2 className="text-xl font-bold">{registerMode ? t("register") : t("login")}</h2>
          {registerMode && (
            <label className="block text-sm text-kam-muted">
              {t("name")}
              <input className="field mt-1" {...form.register("name")} />
            </label>
          )}
          <label className="block text-sm text-kam-muted">
            {t("email")}
            <input className="field mt-1" type="email" autoComplete="username" {...form.register("email")} />
          </label>
          <label className="block text-sm text-kam-muted">
            {t("password")}
            <input className="field mt-1" type="password" autoComplete="current-password" {...form.register("password")} />
          </label>
          {error && <InlineAlert message={error} />}
          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "…" : registerMode ? t("register") : t("login")}
          </Button>
          <button
            type="button"
            className="w-full text-sm text-kam-bright"
            onClick={() => setRegisterMode((value) => !value)}
          >
            {registerMode ? t("haveAccount") : t("createAccount")}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-kam-muted">u@test.com · admin@test.com · P@ssw0rd</p>
      </div>
    </main>
  );
}
