import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  ACCESS_TOKEN_COOKIE,
  LOGIN_PATH,
  OTP_SETUP_PATH,
  PASSWORD_CHANGE_PATH,
  REFRESH_TOKEN_COOKIE,
  isAccessTokenFresh,
  readAccessTokenClaims,
  type AccessTokenClaims,
} from "@/lib/auth/session";

const PUBLIC_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4040";
// 사용자가 브라우저로 여는 BO 주소(예: https://bo.example.com). API refresh의 return_to를 이 출처로 만든다.
// `next start`는 프록시가 넘긴 Host를 무시하고 request.nextUrl을 `localhost:<포트>`로 만들어서, 그대로 넘기면
// API가 허용 출처(ADMIN_ALLOWED_ORIGINS)가 아니라며 400을 준다. 운영 실행은 next.config.ts가 값을 강제하고,
// 개발(`next dev`)은 비워 두면 요청 주소(localhost:4020)를 쓴다.
const BO_PUBLIC_ORIGIN = process.env.BO_PUBLIC_URL?.trim()
  ? new URL(process.env.BO_PUBLIC_URL.trim()).origin
  : null;
// refresh에서 막 돌아왔는데도 AT가 없으면(쿠키 도메인 설정 오류 등) 다시 보내지 않고
// 로그인 화면으로 가게 하는 표시. API와 BO 사이를 끝없이 오가지 않게 한다.
const REFRESH_ATTEMPT_COOKIE = "bo_refresh_attempt";
const REFRESH_ATTEMPT_SECONDS = 10;

// 화면 요청의 경로만 고른다. 세션 발급·갱신·삭제와 권한 판단은 API가 한다(AT는 exp·mcp만 읽음).
// - AT가 없거나 만료 임박이고 RT가 있으면 API refresh(GET)로 보낸다. API가 쿠키를 회전하고 되돌려 보낸다.
// - 비로그인은 로그인 화면, 비밀번호 변경 강제 계정은 변경 화면으로.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const claims = readAccessTokenClaims(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value);
  const hasRefreshToken = Boolean(request.cookies.get(REFRESH_TOKEN_COOKIE)?.value);
  const justRefreshed = request.cookies.has(REFRESH_ATTEMPT_COOKIE);

  if (!isAccessTokenFresh(claims) && hasRefreshToken && !justRefreshed) {
    const refreshUrl = new URL("/api/v1/admin/auth/refresh", PUBLIC_API_BASE_URL);
    const returnTo = BO_PUBLIC_ORIGIN
      ? new URL(`${pathname}${search}`, BO_PUBLIC_ORIGIN).href
      : request.nextUrl.href;
    refreshUrl.searchParams.set("return_to", returnTo);
    const response = NextResponse.redirect(refreshUrl);
    // 링크 이동(RSC fetch)은 교차 출처 redirect를 따라가지 못하고 같은 주소로 전체 이동을 다시
    // 하므로, 표시는 문서 요청에만 남긴다. 아니면 그 전체 이동이 로그인 화면으로 빠진다.
    if (request.headers.get("sec-fetch-dest") !== "document") return response;
    response.cookies.set(REFRESH_ATTEMPT_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: REFRESH_ATTEMPT_SECONDS,
    });
    return response;
  }

  const live = claims !== null && claims.exp > Date.now() / 1000 ? claims : null;
  const response = route(request, pathname, search, live);
  if (justRefreshed) response.cookies.delete(REFRESH_ATTEMPT_COOKIE);
  return response;
}

function route(
  request: NextRequest,
  pathname: string,
  search: string,
  claims: AccessTokenClaims | null,
): NextResponse {
  if (!claims) {
    if (pathname === LOGIN_PATH) return NextResponse.next();

    const loginUrl = new URL(LOGIN_PATH, request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (claims.mcp && pathname !== PASSWORD_CHANGE_PATH) {
    return NextResponse.redirect(new URL(PASSWORD_CHANGE_PATH, request.url));
  }
  // 비밀번호 변경이 먼저, 그다음 owner의 OTP 등록. 등록 전에는 API도 다른 요청을 막는다.
  if (!claims.mcp && claims.osr && pathname !== OTP_SETUP_PATH) {
    return NextResponse.redirect(new URL(OTP_SETUP_PATH, request.url));
  }

  if (pathname === LOGIN_PATH) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      // 정적 파일·이미지 최적화·public 이미지와 링크 prefetch 제외
      source: "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
