import type { ReactNode } from "react";
import { cookies } from "next/headers";

import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { ACCESS_TOKEN_COOKIE, readAccessTokenClaims } from "@/lib/auth/session";

export async function AppShell({ children }: { children: ReactNode }) {
  // 메뉴 노출용. 실제 권한 검사는 API(OwnerAuth)가 한다.
  const claims = readAccessTokenClaims((await cookies()).get(ACCESS_TOKEN_COOKIE)?.value);

  return (
    <div className="flex h-full min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 min-h-0">
        <Sidebar isOwner={claims?.role === "owner"} />
        <main className="flex-1 overflow-y-auto bg-white p-6 dark:bg-zinc-900">{children}</main>
      </div>
    </div>
  );
}
