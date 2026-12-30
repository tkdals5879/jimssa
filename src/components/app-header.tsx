import Link from "next/link";
import type { ReactNode } from "react";

export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-4 lg:px-5">
      <Link href="/trips" className="text-xl font-bold tracking-tight lg:text-lg">
        짐싸
      </Link>
      {children}
    </header>
  );
}
