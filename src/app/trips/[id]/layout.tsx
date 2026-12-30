import type { Metadata } from "next";
import { LiveRefresh } from "@/components/live-refresh";
import { TripBottomNav, TripHeader } from "@/components/trip/trip-nav";
import { AvatarStack } from "@/components/ui/avatar";
import { shortDate } from "@/lib/dates";
import { loadTrip } from "@/server/trip";

export async function generateMetadata({ params }: LayoutProps<"/trips/[id]">): Promise<Metadata> {
  const { trip } = await loadTrip((await params).id);
  return { title: trip.title };
}

export default async function TripLayout({ children, params }: LayoutProps<"/trips/[id]">) {
  const { id } = await params;
  const { trip, approved, startsOn, endsOn, length } = await loadTrip(id);
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <TripHeader tripId={id} title={trip.title} detail={`${shortDate(startsOn)} – ${shortDate(endsOn)} · ${length}`}>
        <AvatarStack people={approved} />
      </TripHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <TripBottomNav tripId={id} />
      <LiveRefresh tripId={id} />
    </div>
  );
}
