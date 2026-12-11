import { cookies } from "next/headers";

import { apiMe } from "@/lib/auth/api";
import { ACCESS_TOKEN_COOKIE, clearSessionCookies } from "@/lib/auth/session";

// 세션이 아직 살아 있는지 API에 확인한다. AT는 만료 전이어도 세션이 폐기(권한 변경·비밀번호
// 초기화·비활성화)됐을 수 있다. 죽었으면 쿠키를 지우고 401 → 다음 요청부터 proxy가 로그인으로 보낸다.
// sid는 RT 회전에도 그대로라 동시 요청이 새 세션을 심었을 가능성이 없어, 여기서는 지워도 안전하다.
export async function GET() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken) {
    return Response.json({ error: { code: "unauthorized", message: "로그인이 필요합니다." } }, { status: 401 });
  }

  const result = await apiMe(accessToken);
  if (result.ok) return new Response(null, { status: 204 });
  if (result.status === 401) {
    clearSessionCookies(cookieStore);
    return Response.json({ error: { code: "unauthorized", message: "로그인이 필요합니다." } }, { status: 401 });
  }
  return Response.json({ error: { code: result.code, message: result.message } }, { status: 502 });
}
