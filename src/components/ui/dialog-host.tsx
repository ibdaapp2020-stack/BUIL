"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useDialogStore } from "@/store/dialog-store";

const textSchema = z.object({
  value: z.string().trim().min(1).max(500),
});

const twoSchema = z.object({
  first: z.string().trim().min(1),
  second: z.string().trim().min(1),
});

export function DialogHost() {
  const current = useDialogStore((state) => state.current);
  const close = useDialogStore((state) => state.close);
  if (!current) return null;

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/55 p-4 backdrop-blur-sm" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl border border-kam-border bg-kam-card p-5 shadow-2xl"
      >
        {current.kind === "confirm" && (
          <SimpleDialog
            icon={current.options.destructive ? "🗑️" : (current.options.icon ?? "⚡")}
            title={current.options.title}
            body={<p className="text-sm leading-6 text-kam-secondary">{current.options.message}</p>}
            cancelLabel={current.options.cancelLabel}
            confirmLabel={current.options.confirmLabel}
            destructive={current.options.destructive}
            onCancel={close}
            onConfirm={() => {
              current.resolve(true);
              useDialogStore.setState({ current: null });
            }}
          />
        )}
        {current.kind === "alert" && (
          <SimpleDialog
            icon={current.options.icon ?? "ℹ️"}
            title={current.options.title}
            body={<p className="text-sm leading-6 break-words text-kam-secondary">{current.options.message}</p>}
            confirmLabel={current.options.confirmLabel}
            onConfirm={() => {
              current.resolve();
              useDialogStore.setState({ current: null });
            }}
          />
        )}
        {current.kind === "prompt" && (
          <PromptDialog
            icon={current.options.icon ?? "✏️"}
            title={current.options.title}
            label={current.options.label}
            hint={current.options.hint}
            initialValue={current.options.initialValue ?? ""}
            confirmLabel={current.options.confirmLabel}
            cancelLabel={current.options.cancelLabel}
            onCancel={close}
            onConfirm={(value) => {
              current.resolve(value);
              useDialogStore.setState({ current: null });
            }}
          />
        )}
        {current.kind === "two" && (
          <TwoFieldDialog
            title={current.options.title}
            firstLabel={current.options.firstLabel}
            secondLabel={current.options.secondLabel}
            firstValue={current.options.firstValue ?? ""}
            secondValue={current.options.secondValue ?? ""}
            confirmLabel={current.options.confirmLabel}
            cancelLabel={current.options.cancelLabel}
            onCancel={close}
            onConfirm={(value) => {
              current.resolve(value);
              useDialogStore.setState({ current: null });
            }}
          />
        )}
      </div>
    </div>
  );
}

function SimpleDialog({
  icon,
  title,
  body,
  confirmLabel,
  cancelLabel,
  destructive,
  onConfirm,
  onCancel,
}: {
  icon: string;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="text-3xl">{icon}</div>
      <h2 className="text-lg font-extrabold">{title}</h2>
      {body}
      <div className="flex gap-2">
        {onCancel && cancelLabel && (
          <Button variant="outline" className="flex-1" onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
        <Button variant={destructive ? "danger" : "primary"} className="flex-1" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}

function PromptDialog({
  icon,
  title,
  label,
  hint,
  initialValue,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  icon: string;
  title: string;
  label?: string;
  hint?: string;
  initialValue: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}) {
  const form = useForm<{ value: string }>({
    resolver: zodResolver(textSchema),
    defaultValues: { value: initialValue },
  });
  useEffect(() => {
    form.reset({ value: initialValue });
  }, [form, initialValue]);
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => onConfirm(values.value.trim()))}
    >
      <div className="text-3xl">{icon}</div>
      <h2 className="text-lg font-extrabold">{title}</h2>
      <label className="block space-y-1 text-sm text-kam-muted">
        {label}
        <input
          autoFocus
          className="w-full rounded-[14px] border border-kam-border bg-kam-elevated px-3 py-3 text-kam-text outline-none focus:border-kam-accent"
          {...form.register("value")}
        />
        {hint && <span className="block text-xs">{hint}</span>}
      </label>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button className="flex-1" type="submit">
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}

function TwoFieldDialog(props: {
  title: string;
  firstLabel: string;
  secondLabel: string;
  firstValue: string;
  secondValue: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: (value: { first: string; second: string }) => void;
  onCancel: () => void;
}) {
  const form = useForm<{ first: string; second: string }>({
    resolver: zodResolver(twoSchema),
    defaultValues: { first: props.firstValue, second: props.secondValue },
  });
  return (
    <form className="space-y-4" onSubmit={form.handleSubmit((values) => props.onConfirm(values))}>
      <h2 className="text-lg font-extrabold">{props.title}</h2>
      <Field label={props.firstLabel} registration={form.register("first")} />
      <Field label={props.secondLabel} registration={form.register("second")} />
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={props.onCancel}>
          {props.cancelLabel}
        </Button>
        <Button className="flex-1" type="submit">
          {props.confirmLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  registration,
}: {
  label: string;
  registration: ReturnType<ReturnType<typeof useForm>["register"]>;
}) {
  return (
    <label className="block space-y-1 text-sm text-kam-muted">
      {label}
      <input
        className="w-full rounded-[14px] border border-kam-border bg-kam-elevated px-3 py-3 text-kam-text outline-none focus:border-kam-accent"
        {...registration}
      />
    </label>
  );
}
