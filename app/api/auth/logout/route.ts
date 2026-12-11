import { cookies } from "next/headers";

import { apiLogout, forwardedClientHeaders } from "@/lib/auth/api";
import { REFRESH_TOKEN_COOKIE, clearSessionCookies } from "@/lib/auth/session";

// API 쪽 세션 폐기가 실패해도(API 다운 등) 브라우저 쿠키는 지운다.
export async function POST(request: Request) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  if (refreshToken) {
    await apiLogout(refreshToken, forwardedClientHeaders(request));
  }

  clearSessionCookies(cookieStore);
  return new Response(null, { status: 204 });
}
