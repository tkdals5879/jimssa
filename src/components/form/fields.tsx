"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/lib/cx";
import { isDate, weekday } from "@/lib/dates";

const BOX =
  "h-12 min-w-0 rounded-[10px] border border-edge bg-white px-3 text-[15px] text-ink placeholder:text-faint focus:border-forest focus:outline-none focus:ring-1 focus:ring-forest";

export const INPUT = `${BOX} w-full`;

export function Label({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: string }) {
  const className = "mb-1.5 block text-[13px] font-bold";
  const content = (
    <>
      {children}
      {hint && <span className="ml-1.5 font-normal text-muted">{hint}</span>}
    </>
  );
  return htmlFor ? <label htmlFor={htmlFor} className={className}>{content}</label> : <span className={className}>{content}</span>;
}

type TextProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  label: string;
  hint?: string;
  onChange: (value: string) => void;
};

export function TextField({ label, hint, onChange, className, ...rest }: TextProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <Label htmlFor={id} hint={hint}>{label}</Label>
      <input id={id} type="text" autoComplete="off" className={cx(INPUT, className)} onChange={(event) => onChange(event.target.value)} {...rest} />
    </div>
  );
}

export function DateInput({ label, value, min, max, onChange, hideLabel }: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      {!hideLabel && <Label htmlFor={id}>{label}</Label>}
      <div className="relative">
        <input
          id={id}
          type="date"
          aria-label={hideLabel ? label : undefined}
          value={value}
          min={min}
          max={max}
          onChange={(event) => onChange(event.target.value)}
          className={cx(INPUT, "pr-9")}
        />
        {isDate(value) && (
          <span aria-hidden="true" className="pointer-events-none absolute right-9 top-1/2 -translate-y-1/2 bg-white pl-1 text-[13px] text-muted">
            ({weekday(value)})
          </span>
        )}
      </div>
    </div>
  );
}

export function TimeInput({ label, value, onChange, className }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cx(BOX, "w-[128px] shrink-0", className)}
    />
  );
}

export function Choice({ name, checked, onSelect, title, detail }: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  detail?: string;
}) {
  return (
    <label
      className={cx(
        "flex min-h-14 min-w-0 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-transit",
        checked ? "border-forest bg-forest-soft" : "border-edge bg-white",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="h-4 w-4 shrink-0 accent-forest outline-none" />
      <span className="min-w-0 text-sm font-bold">
        {title}
        {detail && <span className="block text-xs font-normal text-muted">{detail}</span>}
      </span>
    </label>
  );
}

export function Stepper({ label, text, onMinus, onPlus, minusDisabled, plusDisabled, wide }: {
  label: string;
  text: string;
  onMinus: () => void;
  onPlus: () => void;
  minusDisabled?: boolean;
  plusDisabled?: boolean;
  wide?: boolean;
}) {
  const button = "flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-edge bg-white text-forest hover:bg-hair disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center gap-1">
      <button type="button" className={button} aria-label={`${label} 줄이기`} disabled={minusDisabled} onClick={onMinus}>
        <Icon name="minus" size={14} />
      </button>
      <output aria-live="polite" className={cx("text-center text-[15px] font-bold text-ink", wide ? "min-w-[92px]" : "min-w-14")}>
        {text}
      </output>
      <button type="button" className={button} aria-label={`${label} 늘리기`} disabled={plusDisabled} onClick={onPlus}>
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
}

export function Notice({ tone = "warn", title, children }: { tone?: "warn" | "info"; title?: string; children?: ReactNode }) {
  if (tone === "info") return <div className="rounded-[10px] bg-hair px-4 py-3 text-[13px] leading-relaxed text-muted">{children}</div>;
  return (
    <div className="flex gap-2.5 rounded-[10px] border border-[#FFD8A8] bg-warn-soft px-3 py-3 text-[13px] leading-relaxed text-body">
      <Icon name="warn" className="mt-0.5 text-alert" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold text-ink">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="text-[13px] font-bold leading-relaxed text-danger">{children}</p>;
}
