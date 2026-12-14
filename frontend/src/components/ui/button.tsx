"use client";

import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-kam-accent text-white hover:bg-[#1a87ff] disabled:opacity-50",
  ghost: "bg-transparent text-kam-secondary hover:bg-white/5",
  danger: "bg-kam-error text-white hover:brightness-110",
  outline: "border border-kam-border bg-transparent text-kam-text hover:border-kam-accent",
  green: "bg-kam-green-dark text-white",
  whatsapp: "bg-kam-green text-white",
} as const;

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
