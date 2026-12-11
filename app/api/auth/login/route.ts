import { cookies } from "next/headers";

import { apiLogin, forwardedClientHeaders } from "@/lib/auth/api";
import { writeSessionCookies } from "@/lib/auth/session";

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  unauthorized: "아이디 또는 비밀번호가 올바르지 않습니다.",
  account_locked: "로그인에 5회 연속 실패해 15분간 잠겼습니다. 잠시 후 다시 시도해주세요.",
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { loginId?: unknown; password?: unknown }
    | null;
  const loginId = typeof body?.loginId === "string" ? body.loginId : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!loginId.trim() || !password) {
    return Response.json(
      { error: { code: "validation_error", message: "아이디와 비밀번호를 입력해주세요." } },
      { status: 400 },
    );
  }

  const result = await apiLogin(loginId, password, forwardedClientHeaders(request));
  if (!result.ok) {
    return Response.json(
      {
        error: {
          code: result.code,
          message: LOGIN_ERROR_MESSAGES[result.code] ?? "로그인하지 못했습니다. 잠시 후 다시 시도해주세요.",
        },
      },
      { status: result.status },
    );
  }

  writeSessionCookies(await cookies(), result.data);
  return Response.json({ mustChangePassword: result.data.mustChangePassword });
}
