"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/toast-host";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/services";
import { RepositoryError } from "@/services/repository";
import { useAuthStore } from "@/store/auth-store";
import { toast } from "@/store/toast-store";

const schema = z.object({
  name: z.string().optional(),
  email: z.string().trim().email(),
  password: z.string().min(1),
});

type FormValues = z.infer<typeof schema>;

export function LoginScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const ready = useAuthStore((state) => state.ready);
  const setUser = useAuthStore((state) => state.setUser);
  const [registerMode, setRegisterMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "Test User", email: "u@test.com", password: "P@ssw0rd" },
  });

  useEffect(() => {
    if (ready && user) router.replace(routes.projects);
  }, [ready, router, user]);

  if (!ready || user) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" />
      </div>
    );
  }

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const session = registerMode
        ? await getRepository().register({
            name: values.name?.trim() || "User",
            email: values.email,
            password: values.password,
          })
        : await getRepository().login({ email: values.email, password: values.password });
      setUser(session.user);
      toast.success(registerMode ? t("registerSuccess") : t("loginSuccess"));
      router.replace(routes.projects);
    } catch (err) {
      setError(err instanceof RepositoryError ? err.message : String(err));
    }
  });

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
