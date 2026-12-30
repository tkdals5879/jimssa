import { describe, expect, it } from "vitest";
import { buildCsp } from "@/lib/csp";

describe("buildCsp", () => {
  it("운영 환경에서는 eval과 인라인 스크립트를 막는다", () => {
    const csp = buildCsp("abc", { dev: false, realtimeUrl: "https://demo.supabase.co" });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("wss://demo.supabase.co");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
