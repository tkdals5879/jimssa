import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { googleReady } from "@/server/google";
import { WizardLoader } from "./loader";

export const metadata: Metadata = { title: "새 여행 만들기" };

export default async function NewTripPage() {
  const me = await requireUser("/trips/new");
  return <WizardLoader me={me.name} google={googleReady()} />;
}
