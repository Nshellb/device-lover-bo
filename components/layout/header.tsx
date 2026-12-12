import Image from "next/image";
import Link from "next/link";

import { LogoutButton } from "@/components/auth/logout-button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { ApiRequestError, getMe } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format-date-time";

// API 장애면 헤더만 비워 둔다. 401(세션 폐기)은 던져서 error.tsx가 refresh를 시도하고,
// 안 되면 로그인 화면으로 보내게 한다.
async function loadMe() {
  try {
    return await getMe();
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) throw error;
    return null;
  }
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
            <Link
              href="/account/otp"
              className="hover:text-zinc-950 hover:underline dark:hover:text-zinc-50"
            >
              2단계 인증
            </Link>
          </>
        )}
        <LogoutButton />
      </div>
    </header>
  );
}
