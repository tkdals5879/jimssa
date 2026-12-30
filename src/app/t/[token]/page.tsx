import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { SharedPlan } from "@/components/share/shared-plan";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { airport } from "@/lib/airports";
import { todayIn } from "@/lib/dates";
import { defaultDay } from "@/lib/timeline";
import { currentUser } from "@/server/auth";
import { mapsReady } from "@/server/google";
import { loadShared } from "@/server/share-data";

export const metadata: Metadata = { title: "공유한 여행", robots: { index: false, follow: false } };

export default async function SharedTripPage({ params }: PageProps<"/t/[token]">) {
  const { token } = await params;
  const [shared, user] = await Promise.all([loadShared(token), currentUser()]);
  if (shared?.tripId) redirect(`/trips/${shared.tripId}`);
  if (!shared) {
    return (
      <div className="flex min-h-dvh flex-col">
        <AppHeader />
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="flex w-full max-w-[460px] flex-col items-center rounded-[14px] text-center lg:border lg:border-line lg:bg-white lg:px-10 lg:py-12">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-forest-soft"><Icon name="broken" size={30} /></span>
            <h1 className="mt-5 text-lg font-bold">이 링크는 더 이상 열 수 없어요</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">여행을 만든 사람이 새 링크를 만들었거나 여행을 지웠어요. 일행에게 새 링크를 다시 받아 주세요.</p>
            <Link href="/" className={buttonClass("line", "lg", "mt-5 w-full max-w-[280px]")}>짐싸 처음으로</Link>
          </div>
        </main>
      </div>
    );
  }
  const { view, owner, status } = shared;
  return (
    <SharedPlan
      token={token}
      view={view}
      maps={mapsReady()}
      owner={owner}
      viewer={!user ? "guest" : status === "pending" ? "pending" : "stranger"}
      openDay={defaultDay(view, todayIn(airport(view.airportIn).timeZone))}
    />
  );
}
