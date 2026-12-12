"use client";

import { useState } from "react";

import {
  authErrorClass,
  authInputClass,
  authLabelClass,
  authSubmitClass,
} from "@/components/auth/form-styles";
import { adminFetch, jsonInit } from "@/lib/api/browser";
import { OTP_SETUP_PATH, PASSWORD_CHANGE_PATH } from "@/lib/auth/session";

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  unauthorized: "아이디 또는 비밀번호가 올바르지 않습니다.",
  account_locked:
    "로그인 실패가 많아 계정이 15분간 잠겼습니다. 잠시 후 다시 시도하거나 관리자에게 잠금 해제를 요청해주세요.",
  too_many_attempts: "로그인 시도가 너무 많습니다. 15분쯤 뒤에 다시 시도해주세요.",
  forbidden: "허용되지 않은 주소에서의 로그인입니다. 관리자에게 문의해주세요.",
  invalid_otp: "인증 코드가 올바르지 않습니다. 앱에 새로 뜬 코드로 다시 입력해주세요.",
};

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  // 비밀번호가 맞고 2단계 인증을 켠 계정이면 API가 otp_required로 답한다. 그때부터 코드 칸을 보인다.
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    if (!loginId.trim() || !password) {
      setError("아이디와 비밀번호를 입력해주세요.");
      setSubmitting(false);
      return;
    }
    if (otpStep && !otp.trim()) {
      setError("인증 앱의 6자리 코드(또는 복구 코드)를 입력해주세요.");
      setSubmitting(false);
      return;
    }

    try {
      // API가 세션 쿠키(httpOnly)를 직접 심는다.
      const response = await adminFetch(
        "/api/v1/admin/auth/login",
        jsonInit("POST", otpStep ? { loginId, password, otp: otp.trim() } : { loginId, password }),
      );
      const body = (await response.json().catch(() => null)) as
        | {
            mustChangePassword?: boolean;
            otpSetupRequired?: boolean;
            error?: { code?: string; message?: string };
          }
        | null;

      if (!response.ok) {
        const code = body?.error?.code ?? "";
        if (code === "otp_required") {
          setOtpStep(true);
          return;
        }
        setError(LOGIN_ERROR_MESSAGES[code] ?? body?.error?.message ?? "로그인하지 못했습니다.");
        setOtp("");
        // 코드만 틀렸으면 비밀번호는 두고 코드만 다시 받는다.
        if (code !== "invalid_otp") {
          setPassword("");
          setOtpStep(false);
        }
        return;
      }

      // 전체 이동으로 헤더(/me)까지 새 세션으로 다시 그린다.
      window.location.assign(
        body?.mustChangePassword
          ? PASSWORD_CHANGE_PATH
          : body?.otpSetupRequired
            ? OTP_SETUP_PATH
            : nextPath,
      );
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
      {otpStep && (
        <div>
          <label htmlFor="otp" className={authLabelClass}>
            인증 코드
          </label>
          <input
            id="otp"
            name="otp"
            autoComplete="one-time-code"
            inputMode="text"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="인증 앱의 6자리 코드"
            value={otp}
            onChange={(event) => setOtp(event.target.value)}
            className={authInputClass}
          />
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            휴대폰을 잃어버렸다면 등록 때 받은 복구 코드(예: abcde-fghjk)를 입력하세요.
          </p>
        </div>
      )}
      <button type="submit" disabled={submitting} className={authSubmitClass}>
        {submitting ? "로그인 중…" : otpStep ? "확인" : "로그인"}
      </button>
    </form>
  );
}
