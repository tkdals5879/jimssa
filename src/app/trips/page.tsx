import type { Metadata } from "next";
import { AccountMenu } from "@/components/account-menu";
import { requireUser } from "@/server/auth";

export const metadata: Metadata = { title: "내 여행" };

export default async function TripsPage() {
  const me = await requireUser();
  return (
    <>
      <header className="flex h-14 items-center justify-between border-b border-line bg-white px-4 lg:px-5">
        <span className="text-xl font-bold tracking-tight lg:text-lg">짐싸</span>
        <AccountMenu name={me.name} provider={me.provider} />
      </header>
      <main className="mx-auto w-full max-w-[1000px] px-4 py-6">
        <h1 className="text-[22px] font-bold">내 여행</h1>
      </main>
    </>
  );
}
