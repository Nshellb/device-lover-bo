"use client";

import { useState } from "react";

import {
  authErrorClass,
  authInputClass,
  authLabelClass,
} from "@/components/auth/form-styles";
import { adminFetch, jsonInit, refreshSession } from "@/lib/api/browser";

// 휴대폰 교체 등으로 다시 등록할 때. 비밀번호 + 현재 코드(또는 복구 코드)가 모두 맞아야 한다.
export function OtpDisableForm({ isOwner }: { isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword || !code.trim()) return setError("비밀번호와 인증 코드를 입력해주세요.");
    setBusy(true);
    setError(null);
    try {
      const response = await adminFetch(
        "/api/v1/admin/me/otp/disable",
        jsonInit("POST", { currentPassword, code: code.trim() }),
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        setError(body?.error?.message ?? "해제하지 못했습니다.");
        setCode("");
        return;
      }
      // owner는 해제 즉시 "등록 필요" 상태가 된다. 토큰을 갱신해 화면도 등록으로 가게 한다.
      await refreshSession();
      window.location.reload();
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-6 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300"
      >
        {isOwner ? "해제하고 다시 등록" : "2단계 인증 해제"}
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        {isOwner
          ? "해제하면 바로 새 휴대폰으로 다시 등록하게 됩니다. 기존 복구 코드는 모두 무효가 됩니다."
          : "해제하면 다음 로그인부터 비밀번호만으로 들어옵니다. 기존 복구 코드는 모두 무효가 됩니다."}
      </p>
      {error && (
        <p role="alert" className={authErrorClass}>
          {error}
        </p>
      )}
      <div>
        <label htmlFor="otp-disable-password" className={authLabelClass}>
          현재 비밀번호
        </label>
        <input
          id="otp-disable-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className={authInputClass}
        />
      </div>
      <div>
        <label htmlFor="otp-disable-code" className={authLabelClass}>
          인증 코드 또는 복구 코드
        </label>
        <input
          id="otp-disable-code"
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className={authInputClass}
        />
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300"
        >
          취소
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          해제
        </button>
      </div>
    </form>
  );
}
