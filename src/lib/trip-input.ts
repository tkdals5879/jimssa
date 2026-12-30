import { z } from "zod";
import { findAirport } from "@/lib/airports";
import { diffDays, isDate, isTime, zonedToUtc } from "@/lib/dates";

const AirportCode = z.string().refine((code) => Boolean(findAirport(code)), "공항을 골라 주세요.");
const Overseas = AirportCode.refine((code) => findAirport(code)?.country !== "KR", "해외 공항만 고를 수 있어요.");
const Home = AirportCode.refine((code) => findAirport(code)?.country === "KR", "한국 공항을 골라 주세요.");
const Day = z.string().refine((value) => isDate(value) && value >= "2015-01-01" && value <= "2100-12-31", "날짜를 확인해 주세요.");
const Local = z
  .string()
  .refine((value) => value.length === 16 && value[10] === "T" && isDate(value.slice(0, 10)) && isTime(value.slice(11)), "날짜와 시간을 확인해 주세요.");
const FlightNo = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9 ]{0,10}$/, "편명은 영문과 숫자로 적어 주세요.")
  .nullish()
  .transform((value) => value || null);

export const LodgingInput = z
  .object({
    id: z.uuid().nullish(),
    title: z.string().trim().min(1, "숙소 이름을 적어 주세요.").max(80),
    address: z.string().trim().max(200).nullish().transform((value) => value || null),
    place_id: z.string().max(300).regex(/^[\w-]+$/).nullish(),
    lat: z.number().min(-90).max(90).nullish(),
    lng: z.number().min(-180).max(180).nullish(),
    check_in: Day,
    check_out: Day,
  })
  .refine((stay) => stay.check_out > stay.check_in, { message: "체크아웃은 체크인 다음 날부터 고를 수 있어요.", path: ["check_out"] })
  .refine((stay) => (stay.lat == null) === (stay.lng == null), "위치를 확인해 주세요.");

const Schedule = z.object({
  home_out: Home,
  airport_in: Overseas,
  airport_out: Overseas,
  home_back: Home,
  out_departs_at: Local,
  out_arrives_at: Local,
  back_departs_at: Local,
  back_arrives_at: Local,
  out_flight_no: FlightNo,
  back_flight_no: FlightNo,
  inflight_nights: z.array(Day).max(5),
  lodgings: z.array(LodgingInput).max(30),
});

export type FlightInput = Pick<
  z.infer<typeof Schedule>,
  "home_out" | "airport_in" | "airport_out" | "home_back" | "out_departs_at" | "out_arrives_at" | "back_departs_at" | "back_arrives_at"
>;

const MAX_FLIGHT_HOURS = 40;

export function flightProblem(flights: FlightInput): string | null {
  const zone = (code: string) => findAirport(code)?.timeZone ?? "UTC";
  const outLeave = zonedToUtc(flights.out_departs_at, zone(flights.home_out));
  const outLand = zonedToUtc(flights.out_arrives_at, zone(flights.airport_in));
  const backLeave = zonedToUtc(flights.back_departs_at, zone(flights.airport_out));
  const backLand = zonedToUtc(flights.back_arrives_at, zone(flights.home_back));
  const hours = (from: number, to: number) => (to - from) / 3_600_000;
  if (outLand <= outLeave) return "가는 편 도착이 출발보다 빨라요. 날짜와 시간을 확인해 주세요.";
  if (hours(outLeave, outLand) > MAX_FLIGHT_HOURS) return "가는 편 비행 시간이 너무 길어요. 도착 날짜를 확인해 주세요.";
  if (backLeave <= outLand || flights.back_departs_at <= flights.out_arrives_at) {
    return "오는 편 출발이 여행지 도착보다 빨라요. 날짜를 확인해 주세요.";
  }
  if (backLand <= backLeave) return "오는 편 도착이 출발보다 빨라요. 날짜와 시간을 확인해 주세요.";
  if (hours(backLeave, backLand) > MAX_FLIGHT_HOURS) return "오는 편 비행 시간이 너무 길어요. 도착 날짜를 확인해 주세요.";
  if (diffDays(flights.out_departs_at.slice(0, 10), flights.back_arrives_at.slice(0, 10)) > 60) {
    return "한 번에 만들 수 있는 여행은 60일까지예요.";
  }
  return null;
}

function checkFlights(value: FlightInput, context: z.RefinementCtx) {
  const problem = flightProblem(value);
  if (problem) context.addIssue({ code: "custom", message: problem });
}

export const ScheduleInput = Schedule.superRefine(checkFlights);

const Buffer = z.number().int().min(0).max(360);

export const TripInput = Schedule.extend({
  title: z.string().trim().min(1, "여행 이름을 적어 주세요.").max(40, "여행 이름은 40자까지예요."),
  party_size: z.number().int().min(1).max(20),
  arrival_buffer_min: Buffer,
  departure_buffer_min: Buffer,
  nights_override: z.number().int().min(0).max(90).nullable(),
  days_override: z.number().int().min(1).max(91).nullable(),
}).superRefine(checkFlights);

export type TripInput = z.infer<typeof TripInput>;
export type LodgingInput = z.infer<typeof LodgingInput>;

export function defaultTitle(airportIn: string, airportOut: string): string {
  const cities = [...new Set([findAirport(airportIn)?.city, findAirport(airportOut)?.city].filter(Boolean))];
  return `${cities.join("·")} 여행`;
}

export const TripSettings = z
  .object({
    title: z.string().trim().min(1, "여행 이름을 적어 주세요.").max(40, "여행 이름은 40자까지예요."),
    party_size: z.number().int().min(1).max(20),
    arrival_buffer_min: Buffer,
    departure_buffer_min: Buffer,
    nights_override: z.number().int().min(0).max(90).nullable(),
    days_override: z.number().int().min(1).max(91).nullable(),
    money_display: z.enum(["both", "local", "krw"]),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0);

export type TripSettings = z.infer<typeof TripSettings>;
