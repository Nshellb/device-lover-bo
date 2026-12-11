import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";

import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { apiMe } from "@/lib/auth/api";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session";

const loginAtFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

// 헤더가 실패해도 화면 전체가 깨지지 않도록 /me 실패는 빈 값으로 둔다.
async function loadMe() {
  const accessToken = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken) return null;
  const result = await apiMe(accessToken);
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
            <span>로그인 {loginAtFormatter.format(new Date(me.sessionStartedAt))}</span>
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
