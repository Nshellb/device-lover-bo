// 인증 API 호출. proxy와 Route Handler에서 쓰는 서버 전용 모듈이라 next/headers에
// 의존하지 않는다(proxy에서는 cookies()를 쓸 수 없다).
import type { ApiAdminTokenResponse } from "@/lib/auth/session";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:4040";

export type ApiErrorBody = { error?: { code?: string; message?: string } };

export type AuthApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

// API의 접속기록용. 브라우저 → BO로 들어온 요청의 클라이언트 정보를 넘긴다.
// API와 같은 값. 설정하면 API는 이 값을 실은 로그인만 받고, 로그인 시도 제한의 IP로
// x-admin-client-ip를 믿는다. 운영에서는 반드시 설정한다(없으면 IP를 위조할 수 있다).
const ADMIN_PROXY_SECRET = process.env.ADMIN_PROXY_SECRET;

export function forwardedClientHeaders(request: Request): Record<string, string> {
  return clientHeadersFrom(request.headers);
}

// 브라우저 요청의 헤더로 API에 넘길 클라이언트 정보(IP·UA, 프록시 비밀값)를 만든다.
// API는 이 IP를 로그인 시도 제한과 감사 기록에 쓴다.
export function clientHeadersFrom(incoming: Headers): Record<string, string> {
  const headers: Record<string, string> = {};
  const forwardedFor = incoming.get("x-forwarded-for") ?? incoming.get("x-real-ip");
  const userAgent = incoming.get("user-agent");
  if (forwardedFor) headers["x-forwarded-for"] = forwardedFor;
  if (userAgent) headers["user-agent"] = userAgent;

  if (ADMIN_PROXY_SECRET) {
    headers["x-admin-proxy-secret"] = ADMIN_PROXY_SECRET;
    const clientIp = clientIpOf(incoming);
    if (clientIp) headers["x-admin-client-ip"] = clientIp;
  }
  return headers;
}

// 호스팅의 앞단 프록시가 넣는 x-real-ip를 먼저 믿고, 없으면 x-forwarded-for 첫 값.
// 앞단이 브라우저가 보낸 x-forwarded-for를 지우지 않고 뒤에 덧붙이는 구성이면 첫 값은
// 위조할 수 있으니, 그런 곳에서는 x-real-ip를 설정해야 한다.
function clientIpOf(incoming: Headers): string | null {
  const realIp = incoming.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const first = incoming.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || null;
}

async function call<T>(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown; accessToken?: string; headers?: Record<string, string> },
): Promise<AuthApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(new URL(path, API_BASE_URL), {
      method: init.method,
      cache: "no-store",
      headers: {
        ...init.headers,
        ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
        ...(init.accessToken ? { authorization: `Bearer ${init.accessToken}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    return { ok: false, status: 502, code: "api_unreachable", message: "API 서버에 연결할 수 없습니다." };
  }

  if (response.status === 204) return { ok: true, data: undefined as T };
  if (response.ok) return { ok: true, data: (await response.json()) as T };

  let code = "unknown_error";
  let message = `API request to ${path} failed with status ${response.status}`;
  try {
    const body = (await response.json()) as ApiErrorBody;
    code = body.error?.code ?? code;
    message = body.error?.message ?? message;
  } catch {
    // 본문이 JSON이 아니면 기본값 유지
  }
  return { ok: false, status: response.status, code, message };
}

export function apiLogin(loginId: string, password: string, headers: Record<string, string>) {
  return call<ApiAdminTokenResponse>("/api/v1/admin/auth/login", {
    method: "POST",
    body: { loginId, password },
    headers,
  });
}

export function apiRefresh(refreshToken: string, headers: Record<string, string> = {}) {
  return call<ApiAdminTokenResponse>("/api/v1/admin/auth/refresh", {
    method: "POST",
    body: { refreshToken },
    headers,
  });
}

export function apiLogout(refreshToken: string, headers: Record<string, string>) {
  return call<void>("/api/v1/admin/auth/logout", {
    method: "POST",
    body: { refreshToken },
    headers,
  });
}

export function apiChangePassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
  headers: Record<string, string>,
) {
  return call<void>("/api/v1/admin/me/password", {
    method: "POST",
    body: { currentPassword, newPassword },
    accessToken,
    headers,
  });
}

export type ApiAdminMe = {
  id: string;
  loginId: string;
  name: string;
  email: string | null;
  role: "owner" | "editor";
  mustChangePassword: boolean;
  sessionStartedAt: string;
  lastLoginAt: string | null;
};

export function apiMe(accessToken: string) {
  return call<ApiAdminMe>("/api/v1/admin/me", { method: "GET", accessToken });
}
