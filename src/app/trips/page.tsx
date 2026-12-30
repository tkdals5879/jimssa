import type { Metadata } from "next";
import Link from "next/link";
import { AccountMenu } from "@/components/account-menu";
import { AppHeader } from "@/components/app-header";
import { TripArt } from "@/components/trip/trip-art";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Icon } from "@/components/ui/icon";
import { won } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { cancelRequest } from "@/server/share-actions";
import { listTrips, type PendingCard, type TripCard } from "@/server/trip-list";

export const metadata: Metadata = { title: "내 여행" };

function Upcoming({ trip }: { trip: TripCard }) {
  return (
    <li>
      <Link
        href={`/trips/${trip.id}`}
        className="block overflow-hidden rounded-[14px] border border-line bg-white transition-shadow hover:shadow-md"
      >
        <TripArt />
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-[17px] font-bold">{trip.title}</h3>
            <AvatarStack people={trip.people} size={24} />
          </div>
          <p className="mt-1.5 text-[13px] text-muted">
            {trip.range} · {trip.length}
          </p>
          <p className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1 border-t border-hair pt-3 text-[13px] text-ink">
            <span>장소 <b>{trip.stops}곳</b></span>
            {trip.packTotal > 0 && <span>짐 <b>{trip.packed}/{trip.packTotal}</b></span>}
            {trip.spent > 0 && <span>경비 <b>{won(trip.spent)}</b></span>}
          </p>
        </div>
      </Link>
    </li>
  );
}

function Pending({ trip }: { trip: PendingCard }) {
  return (
    <li className="rounded-[14px] border border-dashed border-edge bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-base font-bold">{trip.title}</h3>
        <span className="shrink-0 rounded bg-hair px-2 py-1 text-xs text-muted">승인 대기</span>
      </div>
      <p className="mt-1.5 text-[13px] text-muted">{trip.range}</p>
      <p className="mt-2 flex items-center gap-2 text-[13px] leading-normal text-ink">
        <Avatar name={trip.owner} color={trip.ownerColor} size={20} />
        {trip.owner}님이 참여 요청을 확인하면 함께 고칠 수 있어요.
      </p>
      <form action={cancelRequest} className="mt-2">
        <input type="hidden" name="trip" value={trip.id} />
        <SubmitButton className="text-[13px] text-muted underline">요청 취소</SubmitButton>
      </form>
    </li>
  );
}

export default async function TripsPage() {
  const me = await requireUser();
  const { upcoming, past, pending } = await listTrips();
  const empty = !upcoming.length && !past.length && !pending.length;

  return (
    <>
      <AppHeader>
        <AccountMenu name={me.name} provider={me.provider} />
      </AppHeader>
      <main className="mx-auto w-full max-w-[1024px] px-4 py-5 lg:py-8">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h1 className="text-[22px] font-bold lg:text-[28px]">내 여행</h1>
          {!empty && (
            <Link href="/trips/new" className={buttonClass("primary", "md", "lg:h-11 lg:text-[15px]")}>
              <Icon name="plus" size={14} />
              새 여행<span className="hidden lg:inline"> 만들기</span>
            </Link>
          )}
        </div>

        {empty && (
          <section className="mx-auto mt-10 flex max-w-[420px] flex-col items-center gap-3 text-center">
            <div className="w-full overflow-hidden rounded-[14px] border border-line">
              <TripArt />
            </div>
            <h2 className="mt-3 text-lg font-bold">아직 만든 여행이 없어요</h2>
            <p className="text-sm leading-relaxed text-muted">
              공항과 숙소만 정하면 첫날과 마지막 날 동선이 자동으로 잡혀요. 장소는 그다음에 하나씩 넣으면 돼요.
            </p>
            <Link href="/trips/new" className={buttonClass("primary", "lg", "mt-2")}>
              <Icon name="plus" size={14} />첫 여행 만들기
            </Link>
            <p className="mt-5 rounded-[10px] bg-hair px-4 py-3 text-left text-[13px] leading-relaxed text-muted">
              공유 링크를 받았나요? 링크를 열면 그 여행을 볼 수 있어요. 로그인하고 참여 요청을 보내면 이 목록에 나타나요.
            </p>
          </section>
        )}

        {(upcoming.length > 0 || pending.length > 0) && (
          <section aria-labelledby="upcoming">
            <h2 id="upcoming" className="mt-3 text-[15px] font-bold">다가오는 여행</h2>
            <ul className="mt-3 grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:mt-5">
              {upcoming.map((trip) => <Upcoming key={trip.id} trip={trip} />)}
              {pending.map((trip) => <Pending key={trip.id} trip={trip} />)}
            </ul>
          </section>
        )}

        {past.length > 0 && (
          <section aria-labelledby="past">
            <h2 id="past" className="mt-6 text-[15px] font-bold">지난 여행</h2>
            <ul className="mt-3 divide-y divide-hair rounded-[14px] border border-line bg-white px-4 lg:mt-5">
              {past.map((trip) => (
                <li key={trip.id}>
                  <Link href={`/trips/${trip.id}`} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{trip.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">{trip.range} · {trip.length}</span>
                    </span>
                    <AvatarStack people={trip.people} size={22} />
                    <Icon name="next" className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
