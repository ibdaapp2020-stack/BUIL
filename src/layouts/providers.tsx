"use client";

import { useEffect } from "react";
import { DialogHost } from "@/components/ui/dialog-host";
import { ToastHost } from "@/components/ui/toast-host";
import { getRepository, prepareRepository } from "@/repositories";
import { useAuthStore } from "@/store/auth-store";
import { useLocaleStore } from "@/store/locale-store";

export function Providers({ children }: { children: React.ReactNode }) {
  const hydrate = useLocaleStore((state) => state.hydrate);
  const setUser = useAuthStore((state) => state.setUser);
  const setReady = useAuthStore((state) => state.setReady);

  useEffect(() => {
    hydrate();
    void prepareRepository()
      .then(() => getRepository().restoreSession())
      .then((user) => setUser(user))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, [hydrate, setReady, setUser]);

  return (
    <>
      {children}
      <ToastHost />
      <DialogHost />
    </>
  );
}
