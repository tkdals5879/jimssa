import { describe, expect, it } from "vitest";
import { withoutKakaoEmail } from "@/lib/kakao";
import { safeNext } from "@/lib/safe-next";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

describe("safeNext", () => {
  it("우리 사이트의 허용된 주소만 돌려준다", () => {
    expect(safeNext("/trips/abc?tab=2")).toBe("/trips/abc?tab=2");
    expect(safeNext("/t/token")).toBe("/t/token");
    for (const bad of [
      "https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)", "/tripsevil",
      "/trips/../../login", "/auth/callback", null, undefined, 3, "/" + "a".repeat(400),
    ]) {
      expect(safeNext(bad)).toBe("/trips");
    }
  });
});

describe("withoutKakaoEmail", () => {
  it("이메일과 사진은 빼고 닉네임만 요청한다", () => {
    const url = new URL(
      withoutKakaoEmail("https://kauth.kakao.com/oauth/authorize?client_id=a&state=s&scope=account_email+profile_image+profile_nickname")!,
    );
    expect(url.searchParams.get("scope")).toBe("profile_nickname");
    expect(url.searchParams.get("state")).toBe("s");
  });

  it("카카오가 아닌 곳으로는 보내지 않는다", () => {
    for (const bad of [null, "", "https://evil.com/?scope=x", "http://kauth.kakao.com/", "https://kauth.kakao.com.evil.com/"]) {
      expect(withoutKakaoEmail(bad)).toBeNull();
    }
  });
});

describe("sessionCookieOptions", () => {
  it("로그인 쿠키는 자바스크립트가 읽을 수 없고 https에서만 오간다", () => {
    expect(sessionCookieOptions("https://jimssa.app")).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax" });
    expect(sessionCookieOptions(undefined).secure).toBe(true);
    expect(sessionCookieOptions("http://localhost:3000").secure).toBe(false);
  });
});
