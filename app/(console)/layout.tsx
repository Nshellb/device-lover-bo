import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { ACCESS_TOKEN_COOKIE, LOGIN_PATH, REFRESH_TOKEN_COOKIE } from "@/lib/auth/session";

// 로그인 후 화면 공통 레이아웃. /login은 이 그룹 밖이라 헤더·사이드바 없이 뜬다.
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // proxy가 링크 prefetch 요청(next-router-prefetch 헤더)을 건너뛰므로, 그 헤더를 직접 붙인
  // 비로그인 요청도 여기서 로그인 화면으로 보낸다. 세션 쿠키가 하나라도 있으면 proxy·API에
  // 맡긴다(만료된 AT를 RT로 갱신하는 일은 proxy가 한다). 데이터 권한은 항상 API가 검사한다.
  const cookieStore = await cookies();
  if (!cookieStore.has(ACCESS_TOKEN_COOKIE) && !cookieStore.has(REFRESH_TOKEN_COOKIE)) {
    redirect(LOGIN_PATH);
  }
  return <AppShell>{children}</AppShell>;
}
