"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { routes } from "@/config/routes";
import { useI18n } from "@/hooks/use-i18n";
import { getRepository } from "@/repositories";
import { RepositoryError } from "@/repositories/repository";
import { useAuthStore } from "@/store/auth-store";
import { toast } from "@/store/toast-store";

const schema = z.object({
  name: z.string().optional(),
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export type LoginFormValues = z.infer<typeof schema>;

export function useLogin() {
  const { t } = useI18n();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const ready = useAuthStore((state) => state.ready);
  const setUser = useAuthStore((state) => state.setUser);
  const [registerMode, setRegisterMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "Test User", email: "u@test.com", password: "P@ssw0rd" },
  });

  useEffect(() => {
    if (ready && user) router.replace(routes.projects);
  }, [ready, router, user]);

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

  return {
    t,
    ready,
    user,
    registerMode,
    setRegisterMode,
    error,
    form,
    submit,
  };
}
