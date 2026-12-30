"use server";

import { z } from "zod";
import { airport, findAirport } from "@/lib/airports";
import { addDays, splitLocal } from "@/lib/dates";
import { around, PlaceId, readPlaces, type PlaceDetails, type PlaceHit } from "@/lib/places";
import { userDb } from "@/lib/supabase/server";
import { currentUser } from "@/server/auth";
import { callGoogle, GoogleUnavailable, LIMIT_MESSAGE } from "@/server/google";
import { detailsOf } from "@/server/places";
import { failure, invalid, type Result } from "@/server/result";

const FIELDS = "places.id,places.displayName.text,places.formattedAddress,places.location,places.types";
const KIND = {
  food: { type: "restaurant", word: "맛집" },
  cafe: { type: "cafe", word: "카페" },
  sight: { type: "tourist_attraction", word: "관광 명소" },
  shopping: { type: "store", word: "쇼핑" },
} as const;

const Search = z.object({
  trip: z.uuid(),
  day: z.number().int().min(1).max(61),
  query: z.string().trim().max(80),
  kind: z.enum(["food", "cafe", "sight", "shopping"]).nullable(),
  near: z.boolean(),
});

function trouble(error: unknown): { ok: false; error: string } {
  if (!(error instanceof GoogleUnavailable)) throw error;
  if (error.reason === "limit") return failure(LIMIT_MESSAGE);
  if (error.reason === "off") return failure("구글 지도 검색이 아직 연결되지 않았어요. 직접 입력해 주세요.");
  return failure("구글 지도에서 답을 받지 못했어요. 잠시 뒤 다시 하거나 직접 입력해 주세요.");
}

export async function searchPlaces(input: unknown): Promise<Result<PlaceHit[]>> {
  const parsed = Search.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { trip: id, day, query, kind, near } = parsed.data;
  if (!query && !kind && !near) return failure("찾을 장소를 적어 주세요.");
  const user = await currentUser();
  const db = await userDb();
  const trip = await db.from("trips").select("airport_in, out_departs_at, lodgings (lat, lng, check_in, check_out)").eq("id", id).maybeSingle();
  if (!user || !trip.data) return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  const date = addDays(splitLocal(trip.data.out_departs_at).date, day - 1);
  const placed = trip.data.lodgings.filter((stay) => stay.lat !== null && stay.lng !== null);
  const stay = placed.find((item) => item.check_in <= date && date < item.check_out) ?? placed.find((item) => item.check_out === date) ?? placed[0];
  if (near && !stay) return failure("숙소 위치를 몰라요. 여행 설정에서 숙소를 검색해 골라 주세요.");
  const place = airport(trip.data.airport_in);
  const center = { lat: stay?.lat ?? place.lat, lng: stay?.lng ?? place.lng };
  try {
    const body = await callGoogle({
      service: "search",
      user: user.id,
      path: "/v1/places:searchText",
      fields: FIELDS,
      body: {
        textQuery: query || (kind ? KIND[kind].word : "가볼 만한 곳"),
        languageCode: "ko",
        pageSize: 10,
        ...(kind ? { includedType: KIND[kind].type } : {}),
        ...(near
          ? { locationRestriction: { rectangle: around(center.lat, center.lng, 1500) } }
          : { locationBias: { circle: { center: { latitude: center.lat, longitude: center.lng }, radius: 30000 } } }),
      },
    });
    return { ok: true, data: readPlaces(body) };
  } catch (error) {
    return trouble(error);
  }
}

export async function searchLodgings(code: unknown, query: unknown): Promise<Result<PlaceHit[]>> {
  const parsed = z
    .object({ code: z.string().refine((value) => Boolean(findAirport(value))), query: z.string().trim().min(1, "숙소 이름을 적어 주세요.").max(80) })
    .safeParse({ code, query });
  if (!parsed.success) return invalid(parsed.error);
  const user = await currentUser();
  if (!user) return failure("다시 로그인해 주세요.");
  const place = airport(parsed.data.code);
  try {
    const body = await callGoogle({
      service: "search",
      user: user.id,
      path: "/v1/places:searchText",
      fields: FIELDS,
      body: {
        textQuery: parsed.data.query, languageCode: "ko", pageSize: 6, includedType: "lodging",
        locationBias: { circle: { center: { latitude: place.lat, longitude: place.lng }, radius: 50000 } },
      },
    });
    return { ok: true, data: readPlaces(body) };
  } catch (error) {
    return trouble(error);
  }
}

export async function placeDetails(id: unknown): Promise<Result<PlaceDetails>> {
  const parsed = PlaceId.safeParse(id);
  if (!parsed.success) return invalid(parsed.error);
  const user = await currentUser();
  if (!user) return failure("다시 로그인해 주세요.");
  try {
    const details = await detailsOf(parsed.data, user.id);
    return details ? { ok: true, data: details } : failure("이 장소의 정보를 읽지 못했어요.");
  } catch (error) {
    return trouble(error);
  }
}
