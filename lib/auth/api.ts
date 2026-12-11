// 인증 API 호출. proxy와 Route Handler에서 쓰는 서버 전용 모듈이라 next/headers에
// 의존하지 않는다(proxy에서는 cookies()를 쓸 수 없다).
import type { ApiAdminTokenResponse } from "@/lib/auth/session";

const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:4040";

export type ApiErrorBody = { error?: { code?: string; message?: string } };

export type AuthApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

// API의 접속기록용. 브라우저 → BO로 들어온 요청의 클라이언트 정보를 넘긴다.
export function forwardedClientHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  const forwardedFor =
    request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
  const userAgent = request.headers.get("user-agent");
  if (forwardedFor) headers["x-forwarded-for"] = forwardedFor;
  if (userAgent) headers["user-agent"] = userAgent;
  return headers;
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
