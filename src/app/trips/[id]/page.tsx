import { notFound } from "next/navigation";
import { z } from "zod";
import { AccountMenu } from "@/components/account-menu";
import { AppHeader } from "@/components/app-header";
import { rangeLabel } from "@/lib/dates";
import { userDb } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";

export default async function TripPage({ params }: PageProps<"/trips/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const me = await requireUser(`/trips/${id}`);
  const db = await userDb();
  const { data } = await db.from("trips").select("title, out_departs_at, back_arrives_at").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <AppHeader>
        <AccountMenu name={me.name} provider={me.provider} />
      </AppHeader>
      <main className="mx-auto w-full max-w-[1024px] px-4 py-8">
        <h1 className="text-[22px] font-bold">{data.title}</h1>
        <p className="mt-1 text-sm text-muted">{rangeLabel(data.out_departs_at.slice(0, 10), data.back_arrives_at.slice(0, 10))}</p>
      </main>
    </>
  );
}
