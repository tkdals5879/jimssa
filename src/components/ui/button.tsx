import type { ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

const TONES = {
  primary: "bg-coral text-ink hover:bg-coral-dark",
  dark: "bg-forest text-white hover:bg-forest-dark",
  line: "border border-edge bg-white text-forest hover:bg-hair",
  danger: "border border-[#F1B5B5] bg-white text-danger hover:bg-[#FFF5F5]",
  plain: "text-forest hover:bg-hair",
} as const;

const SIZES = {
  sm: "h-8 rounded-lg px-3 text-[13px]",
  md: "h-10 rounded-[10px] px-4 text-sm",
  lg: "h-[52px] rounded-[10px] px-5 text-[15px]",
} as const;

export function buttonClass(tone: keyof typeof TONES = "line", size: keyof typeof SIZES = "md", extra?: string) {
  return cx(
    "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-bold transition-colors disabled:opacity-50",
    TONES[tone],
    SIZES[size],
    extra,
  );
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: keyof typeof TONES;
  size?: keyof typeof SIZES;
};

export function Button({ tone, size, className, type = "button", ...rest }: Props) {
  return <button type={type} className={buttonClass(tone, size, className)} {...rest} />;
}
