import type { Airport } from "@/lib/airports";
import { COUNTRIES, CURRENCIES } from "@/lib/countries";

export const PACK_CATEGORIES = ["essential", "clothes", "medicine", "toiletry", "electronics", "shared"] as const;
export type PackCategory = (typeof PACK_CATEGORIES)[number];

export const PACK_NAMES: Record<PackCategory, string> = {
  essential: "필수", clothes: "의류", medicine: "약", toiletry: "세면도구", electronics: "전자기기", shared: "공용 물품",
};

export type PackItem = {
  id: string;
  name: string;
  category: PackCategory | "custom";
  custom_category_id: string | null;
  shared: boolean;
  assignee_id: string | null;
  checked: boolean;
};

export type NewPackItem = Pick<PackItem, "name" | "category" | "custom_category_id">;
export type Suggestion = { name: string; category: Exclude<PackCategory, "shared">; shared: boolean; reason?: string };

type PlugFit = "same" | "maybe" | "adapter";

export function plugFit(country: string): PlugFit {
  const types = COUNTRIES[country]?.plug.split("·") ?? [];
  if (types.includes("F") || types.includes("E")) return "same";
  return types.includes("C") ? "maybe" : "adapter";
}

const SHAPES: Record<string, string> = { A: "11자 모양", G: "네모난 세 갈래", I: "팔자 모양" };

export function countryNotes(countries: readonly string[]): { title: string; text: string }[] {
  return countries.flatMap((code) => {
    const country = COUNTRIES[code];
    if (!country || code === "KR") return [];
    const types = country.plug.split("·");
    const shape = types.length === 1 ? SHAPES[types[0] ?? ""] : undefined;
    const plug = shape ? `${shape}(${country.plug}타입, ${country.voltage})` : `${country.plug}타입(${country.voltage})`;
    const text = {
      same: `콘센트가 ${plug}이라 한국 충전기를 그대로 쓸 수 있어요.`,
      maybe: `콘센트가 ${plug}이라 한국 플러그가 안 맞는 곳이 있어요. 변환 플러그를 챙기면 안심이에요.`,
      adapter: `콘센트가 ${plug}이라 한국 충전기를 쓰려면 변환 플러그가 필요해요. 일행 중 한 명만 챙겨도 돼요.`,
    }[plugFit(code)];
    const low = Number.parseInt(country.voltage, 10) < 200;
    return [{ title: `${country.name} 여행 참고`, text: low ? `${text} 드라이기나 고데기는 전압이 맞는지 확인해 주세요.` : text }];
  });
}

export function suggestions(place: Pick<Airport, "country" | "lat">, month: number): Suggestion[] {
  const country = COUNTRIES[place.country];
  const list: Suggestion[] = [];
  if (country && plugFit(place.country) !== "same") {
    list.push({ name: "변환 플러그", category: "electronics", shared: true, reason: `콘센트가 ${country.plug}타입(${country.voltage})이에요` });
  }
  const latitude = Math.abs(place.lat);
  if (latitude < 20) {
    list.push({ name: "모기 기피제", category: "medicine", shared: true, reason: "더운 지역이라 모기가 있을 수 있어요" });
    list.push({ name: "얇은 겉옷", category: "clothes", shared: false, reason: "실내 냉방이 셀 수 있어요" });
    return list;
  }
  const season = place.lat > 0 ? month : ((month + 5) % 12) + 1;
  if (season === 12 || season <= 2) {
    list.push({ name: "두꺼운 겉옷", category: "clothes", shared: false, reason: `${month}월은 겨울이에요` });
    list.push({ name: "핫팩", category: "medicine", shared: false, reason: "밖에 오래 있을 때 좋아요" });
  } else if (season >= 6 && season <= 8) {
    list.push({ name: "자외선 차단제", category: "toiletry", shared: false, reason: `${month}월은 여름이라 햇볕이 강해요` });
    list.push({ name: "휴대용 선풍기", category: "electronics", shared: false, reason: "더운 날 걸어 다닐 때 좋아요" });
  } else {
    list.push({ name: "얇은 겉옷", category: "clothes", shared: false, reason: `${month}월은 아침저녁으로 쌀쌀할 수 있어요` });
  }
  return list;
}

export function template(currency: string, nights: number): Record<Exclude<PackCategory, "shared">, string[]> {
  const cash = currency === "JPY" ? "엔화 현금" : currency === "KRW" || !CURRENCIES[currency] ? "현지 현금" : `${CURRENCIES[currency].name} 현금`;
  return {
    essential: ["여권", "신분증", "e티켓 사본", cash, "해외 결제 카드", "여행자 보험 증서", "숙소 예약 확인서", "국제운전면허증", "비상 연락처 메모"],
    clothes: [`속옷 ${Math.min(Math.max(nights, 1) + 1, 8)}벌`, "양말", "여벌 옷", "잠옷", "편한 신발", "모자", "수영복", "빨래 주머니"],
    medicine: ["소화제", "두통약", "지사제", "감기약", "멀미약", "밴드", "평소 먹는 약"],
    toiletry: ["칫솔치약", "폼클렌징", "기초 화장품", "샴푸와 바디워시", "면도기", "수건", "물티슈", "렌즈와 세척액"],
    electronics: ["충전기", "보조배터리", "이어폰", "유심 또는 이심", "카메라", "멀티탭"],
  };
}

export function sameName(a: string, b: string) {
  const plain = (value: string) => value.replace(/\s/g, "").toLowerCase();
  return plain(a) === plain(b);
}
