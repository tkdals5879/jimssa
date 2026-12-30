export function withoutKakaoEmail(location: string | null): string | null {
  if (!location) return null;
  try {
    const url = new URL(location);
    if (url.protocol !== "https:" || url.hostname !== "kauth.kakao.com") return null;
    const scopes = (url.searchParams.get("scope") ?? "")
      .split(/[\s,]+/)
      .filter((scope) => scope && scope !== "account_email" && scope !== "profile_image");
    url.searchParams.set("scope", [...new Set(scopes)].join(","));
    return url.toString();
  } catch {
    return null;
  }
}
