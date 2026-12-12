// BO 세션 쿠키. API가 로그인·refresh 때 httpOnly로 심는다(BO·API 공통 상위 도메인).
// 브라우저 JS는 토큰에 접근하지 못하고, 브라우저 요청에는 credentials로 자동으로 실린다.
// 이 앱의 서버(proxy, Server Component)는 읽기만 한다: 서버 렌더링용 API 호출에 Bearer로
// 싣고, AT의 exp·mcp로 화면을 고른다. 쿠키 발급·삭제·CSRF 확인은 API 몫이다.

export const ACCESS_TOKEN_COOKIE = "bo_at";
export const REFRESH_TOKEN_COOKIE = "bo_rt";

// AT 만료 이만큼 전부터 미리 갱신한다(서버 렌더링 도중 만료되지 않게).
const REFRESH_LEEWAY_SECONDS = 60;

export type AccessTokenClaims = {
  sub: string;
  sid: string;
  role: "owner" | "editor";
  /** must_change_password */
  mcp: boolean;
  /** OTP 등록 필요(owner가 2단계 인증을 아직 등록하지 않음). 예전 토큰에는 없다. */
  osr?: boolean;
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
export const OTP_SETUP_PATH = "/account/otp";
export const LOGIN_PATH = "/login";
