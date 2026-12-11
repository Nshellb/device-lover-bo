import { cookies } from "next/headers";

import { toKoreanErrorMessage } from "@/lib/api/error-messages";
import { apiChangePassword, apiRefresh, forwardedClientHeaders } from "@/lib/auth/api";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  writeSessionCookies,
} from "@/lib/auth/session";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { currentPassword?: unknown; newPassword?: unknown }
    | null;
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!accessToken || !refreshToken) {
    return Response.json(
      { error: { code: "unauthorized", message: "로그인이 필요합니다." } },
      { status: 401 },
    );
  }

  const clientHeaders = forwardedClientHeaders(request);
  const changed = await apiChangePassword(accessToken, currentPassword, newPassword, clientHeaders);
  if (!changed.ok) {
    return Response.json(
      { error: { code: changed.code, message: toKoreanErrorMessage(changed.code, changed.message) } },
      { status: changed.status },
    );
  }

  // 비번 변경 직후 AT에는 아직 "변경 필요" 플래그가 남아 있어 바로 갱신한다.
  const refreshed = await apiRefresh(refreshToken, clientHeaders);
  if (refreshed.ok) writeSessionCookies(cookieStore, refreshed.data);

  return new Response(null, { status: 204 });
}
