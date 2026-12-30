import type { ReactNode } from "react";

const PATHS = {
  plus: <path d="M8 3v10M3 8h10" strokeWidth="1.8" />,
  minus: <path d="M3 8h10" strokeWidth="1.8" />,
  close: <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" strokeWidth="1.8" />,
  back: <path d="M10 3L5 8l5 5" strokeWidth="1.8" />,
  next: <path d="M6 3l5 5-5 5" strokeWidth="1.6" />,
  check: <path d="M3 8.5l3.2 3.2L13 4.8" strokeWidth="2" />,
  search: <><circle cx="7" cy="7" r="4.6" /><path d="M10.5 10.5L14 14" /></>,
  clock: <><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.4 1.6" /></>,
  pin: <><path d="M8 14.2S3 9.9 3 6.4a5 5 0 0 1 10 0c0 3.5-5 7.8-5 7.8z" /><circle cx="8" cy="6.4" r="1.7" /></>,
  plane: <path transform="rotate(45 8 8) scale(0.667)" strokeWidth="2.1" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />,
  bag: <><rect x="2" y="5" width="12" height="8.6" rx="1.6" /><path d="M5.6 5V3.6c0-.6.5-1.1 1.1-1.1h2.6c.6 0 1.1.5 1.1 1.1V5M2 9h12" /></>,
  route: <><circle cx="3.6" cy="12.4" r="1.6" /><circle cx="12.4" cy="3.6" r="1.6" /><path d="M5 11.4l6-6.6" /></>,
  receipt: <><path d="M3.5 2v12l1.5-1 1.5 1L8 13l1.5 1 1.5-1 1.5 1V2z" /><path d="M6 5.5h4M6 8.5h4" /></>,
  packed: <><rect x="2.5" y="4.4" width="11" height="9.6" rx="1.6" /><path d="M6 4.4V2.6h4v1.8M5.8 9.2l1.6 1.6 2.8-3" /></>,
  more: <><circle cx="3.4" cy="8" r="0.7" fill="currentColor" /><circle cx="8" cy="8" r="0.7" fill="currentColor" /><circle cx="12.6" cy="8" r="0.7" fill="currentColor" /></>,
  gear: <><circle cx="8" cy="8" r="2.2" /><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6L5 5M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4" /></>,
  link: <><path d="M6.6 9.4a2.6 2.6 0 0 0 3.7 0l2.4-2.4A2.6 2.6 0 0 0 9 3.3l-.8.8" /><path d="M9.4 6.6a2.6 2.6 0 0 0-3.7 0L3.3 9A2.6 2.6 0 0 0 7 12.7l.8-.8" /></>,
  copy: <><rect x="5.5" y="5.5" width="8" height="8" rx="1.4" /><path d="M10.5 5.5V3.9c0-.8-.6-1.4-1.4-1.4H3.9c-.8 0-1.4.6-1.4 1.4v5.2c0 .8.6 1.4 1.4 1.4h1.6" /></>,
  refresh: <><path d="M13 8a5 5 0 1 1-1.5-3.6" /><path d="M13.2 2.2v2.9h-2.9" /></>,
  lock: <><rect x="3.4" y="7" width="9.2" height="6.6" rx="1.4" /><path d="M5.4 7V5.2a2.6 2.6 0 0 1 5.2 0V7" /></>,
  warn: <><path d="M8 2.2l6.2 11H1.8z" /><path d="M8 6.6v3M8 11.4v.1" /></>,
  pencil: <path d="M10.8 2.6l2.6 2.6L5.4 13.2H2.8v-2.6z" />,
  trash: <path d="M3 4.4h10M6.2 4.4V2.8h3.6v1.6M4.4 4.4l.6 9h6l.6-9M6.8 7v4M9.2 7v4" />,
  car: <><path d="M3 8l1.4-3.4a1 1 0 0 1 .9-.6h5.4a1 1 0 0 1 .9.6L13 8" /><rect x="1.8" y="8" width="12.4" height="3.6" rx="1.2" /><path d="M3.6 11.6v1.6M12.4 11.6v1.6" /></>,
  taxi: <><path d="M6.4 4V2.6h3.2V4M3 8l1.4-3.4a1 1 0 0 1 .9-.6h5.4a1 1 0 0 1 .9.6L13 8" /><rect x="1.8" y="8" width="12.4" height="3.6" rx="1.2" /><path d="M3.6 11.6v1.6M12.4 11.6v1.6" /></>,
  transit: <><rect x="3.5" y="1.8" width="9" height="10" rx="2" /><path d="M3.5 7.2h9M5.6 11.8L4.4 14.2M10.4 11.8l1.2 2.4M6 9.5v.1M10 9.5v.1" /></>,
  walk: <><circle cx="8.6" cy="2.6" r="1.4" fill="currentColor" stroke="none" /><path d="M8.2 5.4L7 9.6l-2 4.2M7.8 6.8l2.9 1.8M7 9.6l2.6 1.6 1.1 2.6M8 5.8L5.4 7.8" /></>,
  passport: <><rect x="3.5" y="2" width="9" height="12" rx="1.4" /><circle cx="8" cy="7" r="2" /><path d="M6 11.4h4" /></>,
  shirt: <path d="M5.8 2.6L2 4.8l1.2 2.8 1.4-.6v6.4h6.8V7l1.4.6L14 4.8l-3.8-2.2a2.2 2.2 0 0 1-4.4 0z" />,
  pill: <><rect x="1.6" y="5.4" width="12.8" height="5.2" rx="2.6" transform="rotate(-35 8 8)" /><path d="M6.6 5.9l2.8 4.2" /></>,
  drop: <path d="M8 2s4.4 4.8 4.4 7.8a4.4 4.4 0 0 1-8.8 0C3.6 6.8 8 2 8 2z" />,
  bolt: <path d="M9 1.8L3.6 9H8l-1 5.2L12.4 7H8z" />,
  people: <><circle cx="5.8" cy="5.4" r="2.2" /><path d="M1.8 13c0-2.4 1.8-4 4-4s4 1.6 4 4M10.4 3.5a2.2 2.2 0 0 1 0 3.9M11.6 9.3c1.6.5 2.6 1.9 2.6 3.7" /></>,
  tag: <><path d="M2.4 2.4h5.2l6 6-5.2 5.2-6-6z" /><path d="M5.2 5.2v.1" /></>,
  grip: <g fill="currentColor" stroke="none"><circle cx="5.5" cy="3.5" r="1.2" /><circle cx="10.5" cy="3.5" r="1.2" /><circle cx="5.5" cy="8" r="1.2" /><circle cx="10.5" cy="8" r="1.2" /><circle cx="5.5" cy="12.5" r="1.2" /><circle cx="10.5" cy="12.5" r="1.2" /></g>,
  broken: <path d="M6.2 4.6L5 3.4a2.4 2.4 0 0 0-3.4 3.4l2 2M9.8 11.4l1.2 1.2a2.4 2.4 0 0 0 3.4-3.4l-2-2M10.4 2v2M14 5.6h-2M5.6 14v-2M2 10.4h2" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `shrink-0 ${className}` : "shrink-0"}
    >
      {PATHS[name]}
    </svg>
  );
}
