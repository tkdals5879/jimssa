"use client";

import { useState, useTransition } from "react";
import { ErrorText, Notice } from "@/components/form/fields";
import { AirportFields, FlightFields, LodgingFields } from "@/components/trip/schedule-fields";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { diffDays } from "@/lib/dates";
import { stayWarnings } from "@/lib/nights";
import {
  activeLodgings, airportProblem, draftFlights, draftNights, flightDraftProblem, lodgingProblem, schedulePayload, shiftStays, type ScheduleDraft,
} from "@/lib/schedule-draft";
import { saveSchedule } from "@/server/settings-actions";

export function ScheduleDialog({ tripId, saved, part, google, onClose }: {
  tripId: string;
  saved: ScheduleDraft;
  part: "flights" | "lodgings";
  google: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState(part);
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const patch = (value: Partial<ScheduleDraft>) => {
    setError(null);
    setDraft((current) => ({ ...current, ...value }));
  };
  const before = draftFlights(saved);
  const after = draftFlights(draft);
  const shorter = before && after
    && diffDays(after.out_departs_at.slice(0, 10), after.back_arrives_at.slice(0, 10)) < diffDays(before.out_departs_at.slice(0, 10), before.back_arrives_at.slice(0, 10));

  const save = () => {
    const problem = airportProblem(draft) ?? flightDraftProblem(draft) ?? (step === "lodgings" ? lodgingProblem(draft) : null);
    if (problem) {
      setError(problem);
      return;
    }
    let ready = draft;
    if (step === "flights") {
      ready = shiftStays(draft, saved.outArrives.date);
      const flights = draftFlights(ready)!;
      const nights = draftNights(ready, flights);
      const loose = nights.some((night) => night.kind === "empty") || stayWarnings(flights, activeLodgings(ready), nights).length > 0;
      if (activeLodgings(ready).length > 0 && loose) {
        setDraft(ready);
        setError(null);
        setStep("lodgings");
        return;
      }
    }
    startTransition(async () => {
      const result = await saveSchedule(tripId, schedulePayload(ready));
      if (result.ok) onClose();
      else setError(result.error);
    });
  };

  return (
    <Modal
      key={step}
      wide
      title={step === "flights" ? "기간·항공편" : "숙소"}
      onClose={onClose}
      footer={(
        <div className="flex flex-col gap-2">
          <ErrorText>{error}</ErrorText>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>취소</Button>
            <Button tone="primary" disabled={pending} onClick={save}>저장</Button>
          </div>
        </div>
      )}
    >
      {step === "flights" ? (
        <div className="flex flex-col gap-6">
          <AirportFields draft={draft} onChange={patch} />
          <FlightFields draft={draft} onChange={patch} />
          {shorter && <Notice title="여행이 짧아져요">빠지는 날의 장소와 지출은 지우지 않고 마지막 날로 옮겨요.</Notice>}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {part === "flights" && <Notice title="숙소 날짜도 확인해 주세요">항공편이 바뀌어서 숙소 날짜를 맞춰야 해요. 저장을 누르면 항공편까지 함께 저장돼요.</Notice>}
          <LodgingFields google={google} draft={draft} onChange={patch} />
        </div>
      )}
    </Modal>
  );
}
