import type { Metadata } from "next";
import { LiveRefresh } from "@/components/live-refresh";
import { ShareButton, ShareProvider } from "@/components/share/share-dialog";
import { TripBottomNav, TripHeader } from "@/components/trip/trip-nav";
import { AvatarStack } from "@/components/ui/avatar";
import { shortDate } from "@/lib/dates";
import { loadShare } from "@/server/share-data";
import { loadTrip } from "@/server/trip";

export async function generateMetadata({ params }: LayoutProps<"/trips/[id]">): Promise<Metadata> {
  const { trip } = await loadTrip((await params).id);
  return { title: trip.title };
}

export default async function TripLayout({ children, params }: LayoutProps<"/trips/[id]">) {
  const { id } = await params;
  const { trip, approved, startsOn, endsOn, length } = await loadTrip(id);
  const share = await loadShare(id);
  return (
    <ShareProvider data={share}>
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <TripHeader tripId={id} title={trip.title} detail={`${shortDate(startsOn)} – ${shortDate(endsOn)} · ${length}`}>
        <AvatarStack people={approved} />
        <ShareButton waiting={share.waiting.length} />
      </TripHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <TripBottomNav tripId={id} />
      <LiveRefresh tripId={id} />
    </div>
    </ShareProvider>
  );
}
