"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AppHeader, ErrorState, Spinner } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/services";
import { toast } from "@/store/toast-store";
import type { EngineeringRuleSummary, Role, User } from "@/types/domain";

const schema = z.object({
  code: z.string().trim().min(1).max(20),
  jsonText: z.string().trim().min(2),
});

export function AdminScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [rules, setRules] = useState<EngineeringRuleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { code: "SI", jsonText: "" },
  });

  async function load() {
    await Promise.resolve();
    setLoading(true);
    setError(null);
    try {
      const [nextUsers, nextRules] = await Promise.all([
        getRepository().listUsers(),
        getRepository().listEngineeringRules(),
      ]);
      setUsers(nextUsers);
      setRules(nextRules);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function changeRole(user: User, role: Role) {
    try {
      const updated = await getRepository().updateUser(user.id, { role });
      setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(t("save"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl">
      <AppHeader showBack onBack={() => router.push(routes.settings)} subtitle={t("admin")} />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} action={<Button onClick={() => void load()}>{t("tryAgain")}</Button>} />
      ) : (
        <div className="space-y-6 p-4">
          <section>
            <h2 className="mb-2 font-extrabold">{t("users")}</h2>
            <ul className="divide-y divide-kam-border/50 rounded-2xl border border-kam-border bg-kam-card">
              {users.map((user) => (
                <li key={user.id} className="flex items-center justify-between gap-3 px-3 py-3">
                  <div>
                    <p className="font-semibold">{user.email}</p>
                    <p className="text-xs text-kam-muted">{user.name}</p>
                  </div>
                  <select
                    className="field w-28 py-2"
                    aria-label={user.email}
                    value={user.role}
                    onChange={(event) => void changeRole(user, event.target.value as Role)}
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 font-extrabold">{t("engineeringRules")}</h2>
            <ul className="rounded-2xl border border-kam-border bg-kam-card">
              {rules.map((rule) => (
                <li key={rule.id} className="px-3 py-3 font-semibold">{rule.code}</li>
              ))}
            </ul>
            <form
              className="mt-3 space-y-2 rounded-2xl border border-kam-border bg-kam-card p-3"
              onSubmit={form.handleSubmit(async (values) => {
                try {
                  await getRepository().uploadEngineeringRules(values.code, values.jsonText);
                  toast.success(t("save"));
                  form.reset({ code: values.code, jsonText: "" });
                  await load();
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : String(err));
                }
              })}
            >
              <label className="block text-sm text-kam-muted">
                Code
                <input className="field mt-1" {...form.register("code")} />
              </label>
              <label className="block text-sm text-kam-muted">
                JSON
                <textarea className="field mt-1 min-h-28" {...form.register("jsonText")} />
              </label>
              <input
                type="file"
                accept="application/json,.json"
                aria-label={t("engineeringRules")}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  form.setValue("jsonText", await file.text(), { shouldValidate: true });
                  if (!form.getValues("code")) {
                    form.setValue("code", file.name.replace(/\.json$/i, ""));
                  }
                }}
              />
              <Button type="submit">{t("save")}</Button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
