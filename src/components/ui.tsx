"use client";

import { AlertTriangle, Check, ChevronDown, CircleX, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { create } from "zustand";
import type { LabelWarning } from "@/lib/label";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const BTN = {
  primary: "bg-brand text-panel hover:bg-brand-deep disabled:bg-field",
  outline: "border border-field bg-panel text-ink hover:bg-canvas disabled:text-field",
  ghost: "text-brand hover:bg-brand-soft disabled:text-field",
  danger: "text-bad hover:bg-bad-soft",
};

export const buttonClass = (variant: keyof typeof BTN = "outline", extra?: string) =>
  cx(
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3 py-2 text-[0.95rem] font-medium whitespace-nowrap transition-colors sm:px-3.5",
    BTN[variant],
    extra,
  );

export function Button({ variant = "outline", className, ...p }: ComponentProps<"button"> & { variant?: keyof typeof BTN }) {
  return <button type="button" {...p} className={buttonClass(variant, className)} />;
}

export function IconButton({ label, className, ...p }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...p}
      className={cx("text-mute hover:bg-canvas hover:text-ink grid size-10 shrink-0 place-items-center rounded-md disabled:opacity-40", className)}
    />
  );
}

export const inputClass = "w-full min-h-10 rounded-md border border-field bg-panel px-3 py-2 text-base placeholder:text-field";

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">{label}</span>
        {children}
      </label>
      {hint && <p className="text-mute mt-1 text-sm">{hint}</p>}
    </div>
  );
}

export function TextInput(p: ComponentProps<"input">) {
  return <input type="text" {...p} className={cx(inputClass, p.className)} />;
}

export function Select(p: ComponentProps<"select">) {
  return <select {...p} className={cx(inputClass, p.className)} />;
}

/** ช่องตัวเลข พิมพ์ค่าชั่วคราวที่ยังไม่ครบได้ บันทึกเฉพาะค่าที่อยู่ในช่วง */
export function NumberInput({
  value, onChange, min, max, step = 1, suffix, className, ...rest
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const tidy = (v: number) => (step === 1 ? Math.round(v) : v);
  return (
    <span className={cx("relative block", className)}>
      <input
        {...rest}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={draft ?? String(Math.round(value * 1000) / 1000)}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value !== "" && v >= min && v <= max) onChange(tidy(v));
        }}
        onBlur={() => {
          if (draft) {
            const v = Number(draft);
            if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, tidy(v))));
          }
          setDraft(null);
        }}
        className={cx(inputClass, "tabular-nums", suffix && "pr-11")}
      />
      {suffix && <span className="text-mute pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">{suffix}</span>}
    </span>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="relative flex min-h-10 cursor-pointer items-center justify-between gap-3 py-1">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="bg-field peer-checked:bg-brand peer-focus-visible:outline-brand relative h-6 w-11 shrink-0 rounded-full outline-offset-2 transition-colors peer-focus-visible:outline-2 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-panel after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  );
}

export function Segmented<T extends string>({
  label, value, options, onChange, hideLabel,
}: {
  label: string;
  value: T;
  options: { id: T; label: ReactNode }[];
  onChange: (v: T) => void;
  hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? "sr-only" : "mb-1 text-sm font-medium"}>{label}</legend>
      <div className="border-field bg-panel flex overflow-hidden rounded-md border">
        {options.map((o) => (
          <label
            key={o.id}
            className="has-checked:bg-brand-soft has-checked:text-brand-deep border-line has-focus-visible:outline-brand relative flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 border-r px-2 py-1.5 text-center text-[0.95rem] leading-tight -outline-offset-2 last:border-r-0 has-checked:font-semibold has-focus-visible:outline-2"
          >
            <input type="radio" name={name} className="sr-only" checked={value === o.id} onChange={() => onChange(o.id)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("border-line bg-panel rounded-lg border p-4 md:p-5", className)}>
      {title && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** ส่วนตั้งค่าละเอียด ปิดไว้ก่อน */
export function More({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-line border-t">
      <summary className="flex min-h-12 list-none items-center justify-between py-2 font-medium">
        {title}
        <ChevronDown aria-hidden className="text-mute size-5 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 pt-1 pb-4">{children}</div>
    </details>
  );
}

const TONE = {
  good: { box: "bg-good-soft text-good", Icon: Check },
  warn: { box: "bg-warn-soft text-warn", Icon: AlertTriangle },
  bad: { box: "bg-bad-soft text-bad", Icon: CircleX },
};

export function Notice({ tone, children, action }: { tone: keyof typeof TONE; children: ReactNode; action?: ReactNode }) {
  const { box, Icon } = TONE[tone];
  return (
    <div className={cx("flex flex-wrap items-start gap-2.5 rounded-md px-3 py-2.5 text-[0.95rem] sm:flex-nowrap", box)}>
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-48 flex-1 break-words sm:min-w-0">{children}</div>
      {action}
    </div>
  );
}

export function Warnings({ list }: { list: LabelWarning[] }) {
  return list.map((w) => (
    <Notice key={w.text} tone={w.level === "error" ? "bad" : "warn"}>
      {w.text}
    </Notice>
  ));
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className={cx("bg-panel text-ink m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-lg p-5", wide ? "max-w-4xl" : "max-w-lg")}
    >
      {open && (
        <>
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold">{title}</h2>
            <IconButton label="ปิด" onClick={onClose}>
              <X className="size-5" />
            </IconButton>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

const useToast = create<{ msg: { text: string; bad: boolean; key: number } | null }>(() => ({ msg: null }));
export const toast = (text: string, bad = false) => useToast.setState({ msg: { text, bad, key: Date.now() } });

export function Toaster() {
  const msg = useToast((s) => s.msg);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => useToast.setState({ msg: null }), msg.bad ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center md:bottom-6">
      {msg && (
        <div key={msg.key} className={cx("max-w-lg rounded-md px-4 py-3 text-panel shadow-lg", msg.bad ? "bg-bad" : "bg-ink")}>
          {msg.text}
        </div>
      )}
    </div>
  );
}
