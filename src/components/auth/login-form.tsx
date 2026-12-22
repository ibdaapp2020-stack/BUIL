"use client";

import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden bg-sidebar px-12 py-16 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary font-black">K</div>
          <p className="text-lg font-bold">{t("appTitle")}</p>
        </div>
        <div className="max-w-md space-y-4">
          <Building2 size={36} />
          <h1 className="text-4xl font-bold leading-tight">{t("loginTagline")}</h1>
          <p className="text-sidebar-muted">{t("createFirstProjectHint")}</p>
        </div>
        <p className="text-sm text-sidebar-muted">{t("siStandard")}</p>
      </section>
      <section className="grid place-items-center px-4 py-10">
        <Card className="w-full max-w-[420px]">
          <CardContent className="space-y-4">
            <div>
              <h2 className="text-2xl font-bold">{registerMode ? t("register") : t("login")}</h2>
              <p className="text-sm text-muted">{t("loginTagline")}</p>
            </div>
            <form onSubmit={submit} className="space-y-3">
              {registerMode && (
                <label className="block text-sm font-medium">
                  {t("name")}
                  <Input className="mt-1" {...form.register("name")} />
                </label>
              )}
              <label className="block text-sm font-medium">
                {t("email")}
                <Input className="mt-1" type="email" autoComplete="username" {...form.register("email")} />
              </label>
              <label className="block text-sm font-medium">
                {t("password")}
                <Input className="mt-1" type="password" autoComplete="current-password" {...form.register("password")} />
              </label>
              {error && <InlineAlert message={error} />}
              <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "…" : registerMode ? t("register") : t("login")}
              </Button>
              <button type="button" className="w-full text-sm font-semibold text-primary" onClick={() => setRegisterMode((value) => !value)}>
                {registerMode ? t("haveAccount") : t("createAccount")}
              </button>
            </form>
            <p className="text-center text-xs text-muted">u@test.com · admin@test.com · P@ssw0rd</p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
