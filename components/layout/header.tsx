import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";

import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { apiMe } from "@/lib/auth/api";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format-date-time";

// API 장애 등으로 /me가 실패하면 헤더만 빈 값으로 둔다. 단 401은 세션이 폐기된 것이라
// 던져서 error.tsx가 세션을 확인하고 로그인 화면으로 보내게 한다(API를 안 부르는 화면 대비).
async function loadMe() {
  const accessToken = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken) return null;
  const result = await apiMe(accessToken);
  if (!result.ok && result.status === 401) throw new Error("admin session is no longer valid");
  return result.ok ? result.data : null;
}

export async function Header() {
  const me = await loadMe();

  return (
    <header
      data-app-header
      className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-6 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="flex items-center gap-2.5">
        <Image
          src="/device-lover-logo.svg"
          alt=""
          aria-hidden="true"
          width={657}
          height={726}
          className="h-5 w-auto"
        />
        <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Device Lover BO
        </span>
      </div>

      <div className="flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
        <ThemeToggle />
        {me && (
          <>
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {me.name}
              <span className="ml-1 font-normal text-zinc-400">({me.loginId})</span>
            </span>
            <span>로그인 {formatDateTime(me.sessionStartedAt)}</span>
            <Link
              href="/account/password"
              className="hover:text-zinc-950 hover:underline dark:hover:text-zinc-50"
            >
              비밀번호 변경
            </Link>
          </>
        )}
        <LogoutButton />
      </div>
    </header>
  );
}
