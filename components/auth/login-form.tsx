"use client";

import { useState } from "react";

import {
  authErrorClass,
  authInputClass,
  authLabelClass,
  authSubmitClass,
} from "@/components/auth/form-styles";

const PASSWORD_CHANGE_PATH = "/account/password";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const body = (await response.json().catch(() => null)) as
        | { mustChangePassword?: boolean; error?: { message?: string } }
        | null;

      if (!response.ok) {
        setError(body?.error?.message ?? "로그인하지 못했습니다.");
        setPassword("");
        return;
      }

      // 전체 이동으로 헤더(/me)까지 새 세션으로 다시 그린다.
      window.location.assign(body?.mustChangePassword ? PASSWORD_CHANGE_PATH : nextPath);
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <p role="alert" className={authErrorClass}>
          {error}
        </p>
      )}
      <div>
        <label htmlFor="loginId" className={authLabelClass}>
          아이디
        </label>
        <input
          id="loginId"
          name="loginId"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          autoFocus
          value={loginId}
          onChange={(event) => setLoginId(event.target.value)}
          className={authInputClass}
        />
      </div>
      <div>
        <label htmlFor="password" className={authLabelClass}>
          비밀번호
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={authInputClass}
        />
      </div>
      <button type="submit" disabled={submitting} className={authSubmitClass}>
        {submitting ? "로그인 중…" : "로그인"}
      </button>
    </form>
  );
}
