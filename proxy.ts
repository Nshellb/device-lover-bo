import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { apiRefresh, forwardedClientHeaders } from "@/lib/auth/api";
import {
  ACCESS_TOKEN_COOKIE,
  LOGIN_PATH,
  PASSWORD_CHANGE_PATH,
  REFRESH_TOKEN_COOKIE,
  isAccessTokenFresh,
  readAccessTokenClaims,
  writeSessionCookies,
  type AccessTokenClaims,
  type ApiAdminTokenResponse,
} from "@/lib/auth/session";

// 로그인 없이 열려 있는 경로
const PUBLIC_PATHS = new Set([LOGIN_PATH, "/api/auth/login"]);
// 비밀번호 변경이 강제된 상태에서도 열려 있는 경로
const PASSWORD_CHANGE_ALLOWED = new Set([
  PASSWORD_CHANGE_PATH,
  "/api/auth/password",
  "/api/auth/logout",
  "/api/auth/session",
]);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// 모든 화면·BFF 요청 앞에서
// 1) 변경 요청의 Origin 확인(CSRF)
// 2) AT가 없거나 만료 임박이면 RT로 갱신 → 응답 쿠키와 이번 요청의 쿠키 둘 다 교체
// 3) 비로그인은 로그인 화면(/api는 401), 비번 변경 강제 계정은 변경 화면으로 보낸다.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi && !SAFE_METHODS.has(request.method) && !isSameOrigin(request)) {
    return jsonError(403, "forbidden", "허용되지 않은 출처의 요청입니다.");
  }

  let claims = readAccessTokenClaims(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value);
  let refreshed: ApiAdminTokenResponse | null = null;

  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!isAccessTokenFresh(claims) && refreshToken) {
    const result = await apiRefresh(refreshToken, forwardedClientHeaders(request));
    if (result.ok) {
      refreshed = result.data;
      claims = readAccessTokenClaims(refreshed.accessToken);
      // 이번 요청을 처리할 Server Component·Route Handler도 새 AT를 읽게 한다.
      request.cookies.set(ACCESS_TOKEN_COOKIE, refreshed.accessToken);
      if (refreshed.refreshToken) request.cookies.set(REFRESH_TOKEN_COOKIE, refreshed.refreshToken);
    }
    // 실패해도 쿠키는 지우지 않는다. 동시에 나간 다른 응답이 이미 새 RT를 심었을 수 있어서,
    // 여기서 빈 쿠키를 내리면 멀쩡한 세션을 덮어쓴다. RT가 정말 죽었으면 AT가 만료되는
    // 대로 로그인 화면으로 가고, 쿠키는 로그인·로그아웃 때 교체된다.
  }

  const authenticated = claims !== null && (refreshed !== null || isAccessTokenStillValid(claims));
  const response = route(request, pathname, search, isApi, authenticated ? claims : null);

  if (refreshed) writeSessionCookies(response.cookies, refreshed);
  return response;
}

function route(
  request: NextRequest,
  pathname: string,
  search: string,
  isApi: boolean,
  claims: AccessTokenClaims | null,
): NextResponse {
  if (!claims) {
    if (PUBLIC_PATHS.has(pathname)) return passThrough(request);
    if (isApi) return jsonError(401, "unauthorized", "로그인이 필요합니다.");

    const loginUrl = new URL(LOGIN_PATH, request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (claims.mcp && !PASSWORD_CHANGE_ALLOWED.has(pathname)) {
    if (isApi) return jsonError(403, "password_change_required", "비밀번호를 먼저 변경해야 합니다.");
    return NextResponse.redirect(new URL(PASSWORD_CHANGE_PATH, request.url));
  }

  if (pathname === LOGIN_PATH) return NextResponse.redirect(new URL("/", request.url));
  return passThrough(request);
}

function passThrough(request: NextRequest): NextResponse {
  // request.cookies.set으로 바꾼 cookie 헤더를 다음 단계로 넘긴다.
  return NextResponse.next({ request: { headers: request.headers } });
}

function isAccessTokenStillValid(claims: AccessTokenClaims): boolean {
  return claims.exp > Date.now() / 1000;
}

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export const config = {
  matcher: [
    // 정적 파일·이미지 최적화·public 이미지 제외
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
