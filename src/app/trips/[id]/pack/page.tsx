import { PackView } from "@/components/pack/pack-view";
import { loadPack } from "@/server/pack-data";

export default async function PackPage({ params }: PageProps<"/trips/[id]/pack">) {
  const { id } = await params;
  return <PackView tripId={id} data={await loadPack(id)} />;
}
