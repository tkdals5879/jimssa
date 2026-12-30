import "server-only";
import type { ZodError } from "zod";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  not_allowed: "이 여행을 고칠 수 있는 권한이 없어요.",
  not_found: "이미 지워졌거나 찾을 수 없어요.",
  invalid_input: "입력한 내용을 확인해 주세요.",
  limit_reached: "더 넣을 수 없어요. 넣을 수 있는 최대 개수에 닿았어요.",
  stale_order: "그사이 일정이 바뀌었어요. 새로 불러온 일정에서 다시 해 주세요.",
};

const UNKNOWN = "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.";

export function failure(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export function invalid(error: ZodError): { ok: false; error: string } {
  const message = error.issues.find((issue) => /[가-힣]/.test(issue.message))?.message;
  return failure(message ?? "입력한 내용을 확인해 주세요.");
}

export function dbFailure(error: { message: string; code?: string }): { ok: false; error: string } {
  const known = MESSAGES[error.message];
  if (known) return failure(known);
  if (error.code === "42501") return failure("이 여행을 고칠 수 있는 권한이 없어요.");
  console.error("db_error", error.code ?? "unknown");
  return failure(UNKNOWN);
}
