import { SettingsView } from "@/components/settings/settings-view";
import { splitLocal } from "@/lib/dates";
import { tripLength } from "@/lib/nights";
import { emptyLodging, withLodgingDates, type ScheduleDraft } from "@/lib/schedule-draft";
import { requireUser } from "@/server/auth";
import { googleReady } from "@/server/google";
import { loadTrip } from "@/server/trip";

const moment = (value: string) => {
  const { date, time } = splitLocal(value);
  return { date, time };
};

export default async function SettingsPage({ params }: PageProps<"/trips/[id]/settings">) {
  const { id } = await params;
  const { trip, lodgings, members, approved, isOwner, length } = await loadTrip(id);
  const user = await requireUser(`/trips/${id}/settings`);
  const schedule: ScheduleDraft = {
    home_out: trip.home_out, airport_in: trip.airport_in, airport_out: trip.airport_out, home_back: trip.home_back,
    sameAirport: trip.airport_in === trip.airport_out,
    outDeparts: moment(trip.out_departs_at), outArrives: moment(trip.out_arrives_at),
    backDeparts: moment(trip.back_departs_at), backArrives: moment(trip.back_arrives_at),
    out_flight_no: trip.out_flight_no ?? "", back_flight_no: trip.back_flight_no ?? "",
    sameLodging: lodgings.length < 2,
    lodgings: lodgings.length
      ? lodgings.map((stay) => ({
          key: stay.id, id: stay.id, title: stay.title, address: stay.address ?? "", place_id: stay.place_id,
          lat: stay.lat, lng: stay.lng, check_in: stay.check_in, check_out: stay.check_out,
        }))
      : [emptyLodging()],
    inflight: trip.inflight_nights,
    undecided: [],
  };
  return (
    <SettingsView
      tripId={id}
      title={trip.title}
      schedule={withLodgingDates(schedule)}
      length={length}
      autoLength={tripLength(trip, lodgings, trip.inflight_nights)}
      nights={trip.nights_override}
      days={trip.days_override}
      arrival={trip.arrival_buffer_min}
      departure={trip.departure_buffer_min}
      partySize={trip.party_size}
      money={trip.money_display as "both" | "local" | "krw"}
      people={approved.length}
      waiting={isOwner ? members.filter((member) => member.status === "pending").length : 0}
      isOwner={isOwner}
      google={googleReady()}
      me={{ name: user.name, provider: user.provider, color: members.find((member) => member.mine)?.color ?? 0 }}
    />
  );
}
