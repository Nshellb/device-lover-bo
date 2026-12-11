import type { Metadata } from "next";
import Image from "next/image";

import { LoginForm } from "@/components/auth/login-form";
import { safeNextPath } from "@/lib/auth/session";

export const metadata: Metadata = { title: "로그인" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(Array.isArray(next) ? next[0] : next);

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6 flex items-center gap-2.5">
          <Image
            src="/device-lover-logo.svg"
            alt=""
            aria-hidden="true"
            width={657}
            height={726}
            className="h-6 w-auto"
          />
          <h1 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Device Lover BO
          </h1>
        </div>
        <LoginForm nextPath={nextPath} />
      </div>
    </main>
  );
}
