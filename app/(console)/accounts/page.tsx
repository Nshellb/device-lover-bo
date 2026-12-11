import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { AccountManager } from "@/components/accounts/account-manager";
import { listAdminAccounts } from "@/lib/api/client";
import { ACCESS_TOKEN_COOKIE, readAccessTokenClaims } from "@/lib/auth/session";

export const metadata: Metadata = { title: "BO 계정 관리" };

export default async function AccountsPage() {
  const claims = readAccessTokenClaims((await cookies()).get(ACCESS_TOKEN_COOKIE)?.value);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">BO 계정 관리</h1>
        {claims?.role === "owner" ? (
          <Link href="/accounts/history" className="text-sm text-blue-600 hover:underline dark:text-blue-400">
            변경 기록
          </Link>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        새 계정은 임시 비밀번호로 만들어지고, 첫 로그인 때 비밀번호를 바꿔야 합니다.
      </p>
      <div className="mt-5">
        {claims?.role === "owner" ? (
          <AccountManager initialAccounts={await listAdminAccounts()} currentAdminId={claims.sub} />
        ) : (
          <p className="rounded-lg border border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            계정 관리는 오너 권한이 있는 계정만 사용할 수 있습니다.
          </p>
        )}
      </div>
    </div>
  );
}
