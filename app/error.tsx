"use client";

import { useEffect, useState } from "react";

import { adminFetch } from "@/lib/api/browser";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [checking, setChecking] = useState(true);

  // 운영 빌드에서는 서버 오류 내용이 가려지므로 원인을 직접 확인한다.
  // 세션이 폐기됐으면(권한 변경·비밀번호 초기화·비활성화) 로그인 화면으로 보낸다.
  useEffect(() => {
    console.error(error);
    let cancelled = false;
    // 401이면 adminFetch가 refresh를 시도하고, 안 되면 로그인 화면으로 보낸다.
    adminFetch("/api/v1/admin/me")
      .then((response) => {
        if (cancelled || response.status === 401) return;
        setChecking(false);
      })
      .catch(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [error]);

  if (checking) return null;

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        API 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
      >
        다시 시도
      </button>
    </div>
  );
}
