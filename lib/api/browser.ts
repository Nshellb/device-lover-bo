// Client Component가 API를 직접 부를 때 쓰는 fetch. 세션은 API가 심은 httpOnly 쿠키로 실린다.
// - 401: refresh 후 한 번 다시 시도, 안 되면 로그인 화면
// - 403 password_change_required: 비밀번호 변경 화면
// - 403 otp_setup_required: 2단계 인증(OTP) 등록 화면
// - 오류 message는 화면용 한국어로 바꾼다(응답 모양은 API와 같다).
import { toKoreanErrorMessage } from "@/lib/api/error-messages";
import type { ApiErrorEnvelope } from "@/lib/api/types";
import { LOGIN_PATH, OTP_SETUP_PATH, PASSWORD_CHANGE_PATH } from "@/lib/auth/session";

const PUBLIC_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4040";
const AUTH_PATH_PREFIX = "/api/v1/admin/auth/";

function adminApiUrl(path: string): string {
  return new URL(path, PUBLIC_API_BASE_URL).toString();
}

let refreshing: Promise<boolean> | null = null;

// 여러 요청이 동시에 401을 받아도 refresh는 한 번만 보낸다(RT 회전이 꼬이지 않게).
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(adminApiUrl(`${AUTH_PATH_PREFIX}refresh`), {
    method: "POST",
    credentials: "include",
    cache: "no-store",
  })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function redirectToLogin(): void {
  const next = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`${LOGIN_PATH}?next=${encodeURIComponent(next)}`);
}

export function jsonInit(method: "POST" | "PUT" | "PATCH", body: unknown): RequestInit {
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

export async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () =>
    fetch(adminApiUrl(path), { ...init, credentials: "include", cache: "no-store" });

  let response = await send();
  if (response.status === 401 && !path.startsWith(AUTH_PATH_PREFIX)) {
    if (await refreshSession()) {
      response = await send();
    }
    if (response.status === 401) redirectToLogin();
  }
  if (response.ok) return response;

  let code = "unknown_error";
  let message = "요청을 처리하지 못했습니다.";
  try {
    const body = (await response.json()) as ApiErrorEnvelope;
    code = body.error?.code ?? code;
    message = body.error?.message ?? message;
  } catch {
    // 본문이 JSON이 아니면(408 등) 기본값 유지
  }
  if (code === "password_change_required" && window.location.pathname !== PASSWORD_CHANGE_PATH) {
    window.location.assign(PASSWORD_CHANGE_PATH);
  }
  if (code === "otp_setup_required" && window.location.pathname !== OTP_SETUP_PATH) {
    window.location.assign(OTP_SETUP_PATH);
  }
  return Response.json(
    { error: { code, message: toKoreanErrorMessage(code, message) } },
    { status: response.status },
  );
}
