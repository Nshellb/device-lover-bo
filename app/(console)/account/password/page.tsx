import type { Metadata } from "next";
import { cookies } from "next/headers";

import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { ACCESS_TOKEN_COOKIE, readAccessTokenClaims } from "@/lib/auth/session";

export const metadata: Metadata = { title: "비밀번호 변경" };

export default async function ChangePasswordPage() {
  const claims = readAccessTokenClaims((await cookies()).get(ACCESS_TOKEN_COOKIE)?.value);
  const forced = claims?.mcp ?? false;

  return (
    <div className="max-w-md">
      <h1 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">비밀번호 변경</h1>
      {forced && (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          초기 비밀번호로 로그인했습니다. 다른 메뉴를 쓰려면 먼저 비밀번호를 변경해주세요.
        </p>
      )}
      <ChangePasswordForm />
    </div>
  );
}
