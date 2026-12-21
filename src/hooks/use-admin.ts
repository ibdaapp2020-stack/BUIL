"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { toast } from "@/store/toast-store";
import type { EngineeringRuleSummary, Role, User } from "@/types/domain";

const schema = z.object({
  code: z.string().trim().min(1).max(20),
  jsonText: z.string().trim().min(2),
});

export function useAdmin() {
  const { t } = useI18n();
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

  async function saveRules(values: z.infer<typeof schema>) {
    try {
      await getRepository().uploadEngineeringRules(values.code, values.jsonText);
      toast.success(t("save"));
      form.reset({ code: values.code, jsonText: "" });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }

  return { t, users, rules, loading, error, form, load, changeRole, saveRules };
}
