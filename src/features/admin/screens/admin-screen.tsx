"use client";

import { ErrorState, Spinner } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdmin } from "@/hooks/use-admin";
import type { Role } from "@/types/domain";

export function AdminScreen() {
  const admin = useAdmin();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{admin.t("admin")}</h1>
      {admin.loading ? (
        <Spinner />
      ) : admin.error ? (
        <ErrorState message={admin.error} action={<Button onClick={() => void admin.load()}>{admin.t("tryAgain")}</Button>} />
      ) : (
        <>
          <section>
            <h2 className="mb-2 font-bold">{admin.t("users")}</h2>
            <Card>
              <ul className="divide-y divide-border">
                {admin.users.map((user) => (
                  <li key={user.id} className="flex items-center justify-between gap-3 px-3 py-3">
                    <div>
                      <p className="font-semibold">{user.email}</p>
                      <p className="text-xs text-muted">{user.name}</p>
                    </div>
                    <select
                      className="field w-28 py-2"
                      aria-label={user.email}
                      value={user.role}
                      onChange={(event) => void admin.changeRole(user, event.target.value as Role)}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
          <section>
            <h2 className="mb-2 font-bold">{admin.t("engineeringRules")}</h2>
            <Card>
              <ul>
                {admin.rules.map((rule) => (
                  <li key={rule.id} className="px-3 py-3 font-semibold">{rule.code}</li>
                ))}
              </ul>
            </Card>
            <form
              className="mt-3 space-y-2 rounded-xl border border-border bg-white p-3"
              onSubmit={admin.form.handleSubmit((values) => void admin.saveRules(values))}
            >
              <label className="block text-sm">
                Code
                <input className="field mt-1" {...admin.form.register("code")} />
              </label>
              <label className="block text-sm">
                JSON
                <textarea className="field mt-1 min-h-28" {...admin.form.register("jsonText")} />
              </label>
              <input
                type="file"
                accept="application/json,.json"
                aria-label={admin.t("engineeringRules")}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  admin.form.setValue("jsonText", await file.text(), { shouldValidate: true });
                  if (!admin.form.getValues("code")) {
                    admin.form.setValue("code", file.name.replace(/\.json$/i, ""));
                  }
                }}
              />
              <Button type="submit">{admin.t("save")}</Button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
