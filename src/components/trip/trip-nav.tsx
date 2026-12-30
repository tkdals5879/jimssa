"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { cx } from "@/lib/cx";

type Tab = { path: string; name: string; icon: IconName; mobile?: boolean };

const TABS: Tab[] = [
  { path: "", name: "일정", icon: "route" },
  { path: "/settle", name: "정산", icon: "receipt" },
  { path: "/pack", name: "체크리스트", icon: "packed" },
  { path: "/settings", name: "더보기", icon: "more", mobile: true },
];

function useActive(tripId: string) {
  const pathname = usePathname();
  const base = `/trips/${tripId}`;
  return (tab: Tab) => pathname === `${base}${tab.path}`;
}

export function TripHeader({ tripId, title, detail, children }: { tripId: string; title: string; detail: string; children: ReactNode }) {
  const active = useActive(tripId);
  const floating = active(TABS[0]!);
  return (
    <header
      className={cx(
        "z-20 flex shrink-0 items-center gap-2 bg-white lg:static lg:mx-0 lg:h-14 lg:rounded-none lg:border-b lg:border-line lg:px-5 lg:shadow-none",
        floating ? "absolute inset-x-3 top-3 h-[54px] rounded-[10px] px-3 shadow-md" : "h-14 border-b border-line px-4",
      )}
    >
      <Link href="/trips" className="mr-6 hidden text-lg font-bold tracking-tight lg:block">짐싸</Link>
      <Link href="/trips" aria-label="내 여행으로" className="-ml-1 p-1 lg:hidden"><Icon name="back" size={18} /></Link>
      <div className="min-w-0 flex-1 lg:flex lg:flex-none lg:items-baseline lg:gap-2.5">
        <p className="truncate text-[15px] font-bold lg:max-w-[260px]">{title}</p>
        <p className="truncate text-xs text-muted lg:text-[13px]">{detail}</p>
      </div>
      <nav aria-label="여행 메뉴" className="ml-4 hidden h-full flex-1 lg:flex">
        {TABS.filter((tab) => !tab.mobile).map((tab) => (
          <Link
            key={tab.path}
            href={`/trips/${tripId}${tab.path}`}
            aria-current={active(tab) ? "page" : undefined}
            className={cx(
              "flex h-full items-center border-b-[3px] px-3 pt-[3px] text-sm",
              active(tab) ? "border-coral font-bold" : "border-transparent text-body hover:text-forest",
            )}
          >
            {tab.name}
          </Link>
        ))}
      </nav>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        <Link
          href={`/trips/${tripId}/settings`}
          aria-label="여행 설정"
          aria-current={active({ path: "/settings", name: "", icon: "gear" }) ? "page" : undefined}
          className="hidden h-9 w-9 items-center justify-center rounded-[10px] border border-edge hover:bg-hair aria-[current]:border-forest aria-[current]:bg-forest-soft lg:flex"
        >
          <Icon name="gear" size={16} />
        </Link>
      </div>
    </header>
  );
}

export function TripBottomNav({ tripId }: { tripId: string }) {
  const active = useActive(tripId);
  return (
    <nav aria-label="여행 메뉴" className="flex shrink-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      {TABS.map((tab) => (
        <Link
          key={tab.path}
          href={`/trips/${tripId}${tab.path}`}
          aria-current={active(tab) ? "page" : undefined}
          className={cx("relative flex h-[68px] flex-1 flex-col items-center justify-center gap-1 text-[11px]", active(tab) ? "font-bold" : "text-muted")}
        >
          {active(tab) && <span className="absolute top-0 h-[3px] w-7 bg-coral" />}
          <Icon name={tab.icon} size={20} />
          {tab.name}
        </Link>
      ))}
    </nav>
  );
}
