"use client";

import { LoginForm } from "@/components/auth/login-form";
import { useLogin } from "@/hooks/use-login";

export function LoginScreen() {
  const login = useLogin();

  if (!login.ready || login.user) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-kam-border border-t-kam-bright" />
      </div>
    );
  }

  return <LoginForm {...login} />;
}
