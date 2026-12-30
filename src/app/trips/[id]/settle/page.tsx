import { SettleView } from "@/components/settle/settle-view";
import { loadSettle } from "@/server/settle-data";

export default async function SettlePage({ params }: PageProps<"/trips/[id]/settle">) {
  const { id } = await params;
  return <SettleView tripId={id} data={await loadSettle(id)} />;
}
