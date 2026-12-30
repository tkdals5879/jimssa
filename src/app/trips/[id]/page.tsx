import { PlanView } from "@/components/plan/plan-view";
import { airport } from "@/lib/airports";
import { todayIn } from "@/lib/dates";
import { defaultDay } from "@/lib/timeline";
import { googleReady, mapsReady } from "@/server/google";
import { loadPlan } from "@/server/trip";

export default async function PlanPage({ params }: PageProps<"/trips/[id]">) {
  const { id } = await params;
  const view = await loadPlan(id);
  return (
    <PlanView tripId={id} view={view} google={googleReady()} maps={mapsReady()} city={airport(view.airportIn).city} openDay={defaultDay(view, todayIn(airport(view.airportIn).timeZone))} />
  );
}
