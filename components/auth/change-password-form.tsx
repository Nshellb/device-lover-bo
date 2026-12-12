"use client";

import { useState } from "react";

import {
  authErrorClass,
  authInputClass,
  authLabelClass,
  authSubmitClass,
} from "@/components/auth/form-styles";
import { adminFetch, jsonInit, refreshSession } from "@/lib/api/browser";

// API(device-lover-api src/admin_auth/password.rs)와 같은 규칙. 최종 검증은 API가 한다.
const MIN_LENGTH = 10;

function passwordPolicyError(password: string): string | null {
  if (password.length < MIN_LENGTH) return `비밀번호는 ${MIN_LENGTH}자 이상이어야 합니다.`;
  if (/\s/.test(password)) return "비밀번호에 공백을 넣을 수 없습니다.";
  const kinds = [/[A-Za-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password));
  if (kinds.length < 2) return "영문, 숫자, 특수문자 중 2종류 이상을 조합해주세요.";
  return null;
}

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const policyError = passwordPolicyError(newPassword);
    if (policyError) return setError(policyError);
    if (newPassword !== confirmPassword) return setError("새 비밀번호 확인이 일치하지 않습니다.");
    if (newPassword === currentPassword) {
      return setError("새 비밀번호는 현재 비밀번호와 달라야 합니다.");
    }

    setSubmitting(true);
    try {
      const response = await adminFetch(
        "/api/v1/admin/me/password",
        jsonInit("POST", { currentPassword, newPassword }),
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(body?.error?.message ?? "비밀번호를 변경하지 못했습니다.");
        return;
      }

      // 다른 기기의 로그인은 API가 모두 종료시켰다. 현재 세션은 유지되지만 AT에는 아직
      // "변경 필요" 표시가 남아 있어 바로 갱신한다.
      await refreshSession();
      window.location.assign("/");
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
      {error && (
        <p role="alert" className={authErrorClass}>
          {error}
        </p>
      )}
      <div>
        <label htmlFor="currentPassword" className={authLabelClass}>
          현재 비밀번호
        </label>
        <input
          id="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className={authInputClass}
        />
      </div>
      <div>
        <label htmlFor="newPassword" className={authLabelClass}>
          새 비밀번호
        </label>
        <input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          required
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          className={authInputClass}
        />
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {MIN_LENGTH}자 이상, 영문·숫자·특수문자 중 2종류 이상
        </p>
      </div>
      <div>
        <label htmlFor="confirmPassword" className={authLabelClass}>
          새 비밀번호 확인
        </label>
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className={authInputClass}
        />
      </div>
      <button type="submit" disabled={submitting} className={authSubmitClass}>
        {submitting ? "변경 중…" : "비밀번호 변경"}
      </button>
    </form>
  );
}
