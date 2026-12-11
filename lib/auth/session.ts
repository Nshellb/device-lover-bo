// BO 세션 쿠키. 브라우저 JS는 토큰에 접근하지 못하고(httpOnly), 이 앱의 서버
// (proxy, Route Handler, Server Component)만 읽어 API에 Bearer로 전달한다.
//
// SameSite는 Strict가 아니라 Lax다. Strict면 슬랙·메일 링크로 들어올 때 첫 요청에
// 쿠키가 빠져 로그인 화면으로 튕긴다. 쿠키를 싣는 변경 요청(POST 등)은 Lax에서도
// 교차 사이트로 전송되지 않고, proxy가 Origin까지 확인한다.

export const ACCESS_TOKEN_COOKIE = "bo_at";
export const REFRESH_TOKEN_COOKIE = "bo_rt";

// AT 만료 이만큼 전부터 미리 갱신한다.
export const REFRESH_LEEWAY_SECONDS = 60;

export type ApiAdminTokenResponse = {
  accessToken: string;
  accessTokenExpiresAt: string;
  /** 동시 refresh grace 구간에서는 null — 기존 RT 쿠키를 그대로 둔다. */
  refreshToken: string | null;
  refreshTokenExpiresAt: string;
  mustChangePassword: boolean;
};

type CookieOptions = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

// NextResponse.cookies와 next/headers cookies() 모두 이 모양을 만족한다.
type CookieWriter = {
  set(name: string, value: string, options: CookieOptions): unknown;
};

function baseOptions(maxAge: number): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(0, Math.floor(maxAge)),
  };
}

function secondsUntil(iso: string): number {
  return (new Date(iso).getTime() - Date.now()) / 1000;
}

export function writeSessionCookies(cookies: CookieWriter, tokens: ApiAdminTokenResponse) {
  cookies.set(
    ACCESS_TOKEN_COOKIE,
    tokens.accessToken,
    baseOptions(secondsUntil(tokens.accessTokenExpiresAt)),
  );

  const refreshMaxAge = baseOptions(secondsUntil(tokens.refreshTokenExpiresAt));
  if (tokens.refreshToken) {
    cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, refreshMaxAge);
  }
}

export function clearSessionCookies(cookies: CookieWriter) {
  cookies.set(ACCESS_TOKEN_COOKIE, "", baseOptions(0));
  cookies.set(REFRESH_TOKEN_COOKIE, "", baseOptions(0));
}

export type AccessTokenClaims = {
  sub: string;
  sid: string;
  role: "owner" | "editor";
  /** must_change_password */
  mcp: boolean;
  exp: number;
};

// 서명을 검증하지 않고 payload만 읽는다. 라우팅 판단(만료 임박·비번 변경 강제)에만
// 쓰고, 권한 판단은 항상 API가 서명을 검증해서 한다.
export function readAccessTokenClaims(token: string | undefined): AccessTokenClaims | null {
  if (!token) return null;
  const payload = token.split(".")[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "="));
    const claims = JSON.parse(json) as Partial<AccessTokenClaims>;
    if (typeof claims.exp !== "number" || typeof claims.sub !== "string") return null;
    return claims as AccessTokenClaims;
  } catch {
    return null;
  }
}

export function isAccessTokenFresh(claims: AccessTokenClaims | null): claims is AccessTokenClaims {
  return claims !== null && claims.exp - Date.now() / 1000 > REFRESH_LEEWAY_SECONDS;
}

// 로그인 후 돌아갈 경로. 외부 URL로의 오픈 리다이렉트를 막는다.
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}

export const PASSWORD_CHANGE_PATH = "/account/password";
export const LOGIN_PATH = "/login";
