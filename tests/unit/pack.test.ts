import { describe, expect, it } from "vitest";
import { countryNotes, plugFit, sameName, suggestions, template } from "@/lib/pack";

describe("체크리스트", () => {
  it("나라에 따라 플러그 안내가 달라진다", () => {
    expect([plugFit("JP"), plugFit("FR"), plugFit("VN"), plugFit("GB")]).toEqual(["adapter", "same", "maybe", "adapter"]);
    const [note] = countryNotes(["JP", "KR"]);
    expect(note).toMatchObject({ title: "일본 여행 참고" });
    expect(note?.text).toContain("11자 모양(A타입, 100V)");
    expect(countryNotes(["JP", "KR"])).toHaveLength(1);
    expect(countryNotes(["DE"])[0]?.text).toContain("그대로 쓸 수 있어요");
  });
  it("가는 곳과 달에 맞춰 추천한다", () => {
    const names = (country: string, lat: number, month: number) => suggestions({ country, lat }, month).map((item) => item.name);
    expect(names("JP", 33, 11)).toEqual(["변환 플러그", "얇은 겉옷"]);
    expect(names("DE", 50, 1)).toContain("두꺼운 겉옷");
    expect(names("AU", -33, 1)).toContain("자외선 차단제");
    expect(names("AU", -33, 7)).toContain("두꺼운 겉옷");
    expect(names("SG", 1, 1)).toContain("모기 기피제");
  });
  it("템플릿에 통화와 박수를 넣는다", () => {
    expect(template("JPY", 4).essential).toContain("엔화 현금");
    expect(template("JPY", 4).clothes[0]).toBe("속옷 5벌");
    expect(sameName("변환플러그", "변환 플러그")).toBe(true);
  });
});
