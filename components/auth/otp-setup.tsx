"use client";

import { useState } from "react";

import {
  authErrorClass,
  authInputClass,
  authLabelClass,
  authSubmitClass,
} from "@/components/auth/form-styles";
import { adminFetch, jsonInit, refreshSession } from "@/lib/api/browser";

type SetupResponse = {
  secret: string;
  otpauthUri: string;
  qrSvg: string;
  expiresInMinutes: number;
};

async function readError(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? fallback;
}

// 등록: 시작(비밀값·QR 발급) → 인증 앱에 추가 → 첫 코드 확인 → 복구 코드 보관 → 세션 갱신.
export function OtpSetup() {
  const [setup, setSetup] = useState<SetupResponse | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const response = await adminFetch("/api/v1/admin/me/otp/setup", { method: "POST" });
      if (!response.ok) return setError(await readError(response, "등록을 시작하지 못했습니다."));
      setSetup((await response.json()) as SetupResponse);
      setCode("");
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code.replace(/\s/g, ""))) return setError("인증 앱의 6자리 숫자를 입력해주세요.");
    setBusy(true);
    setError(null);
    try {
      const response = await adminFetch("/api/v1/admin/me/otp/enable", jsonInit("POST", { code }));
      if (!response.ok) return setError(await readError(response, "등록하지 못했습니다."));
      const body = (await response.json()) as { recoveryCodes: string[] };
      setRecoveryCodes(body.recoveryCodes);
      setSetup(null);
    } catch {
      setError("서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCodes() {
    if (!recoveryCodes) return;
    try {
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setCopied(true);
    } catch {
      setError("복사하지 못했습니다. 직접 옮겨 적어주세요.");
    }
  }

  async function finish() {
    // 현재 AT에는 아직 "등록 필요" 표시가 남아 있어 바로 갱신한다(다른 기기 로그인은 API가 종료).
    await refreshSession();
    window.location.assign("/");
  }

  if (recoveryCodes) {
    return (
      <div className="mt-6 flex flex-col gap-4">
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          2단계 인증을 등록했습니다. 다른 기기의 로그인은 종료됐습니다.
        </p>
        <div>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">복구 코드</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            휴대폰을 잃어버렸을 때 인증 코드 대신 한 번씩 쓸 수 있습니다. 이 화면을 벗어나면 다시 볼 수
            없으니 비밀번호 관리자 등 안전한 곳에 보관하세요.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-sm text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
            {recoveryCodes.map((recoveryCode) => (
              <li key={recoveryCode}>{recoveryCode}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={copyCodes}
            className="mt-2 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300"
          >
            {copied ? "복사됨" : "전체 복사"}
          </button>
        </div>
        {error && (
          <p role="alert" className={authErrorClass}>
            {error}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
          <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
          복구 코드를 안전한 곳에 보관했습니다
        </label>
        <button type="button" onClick={finish} disabled={!saved} className={authSubmitClass}>
          완료
        </button>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="mt-6 flex flex-col gap-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-600 dark:text-zinc-300">
          <li>휴대폰에 Google Authenticator 같은 인증 앱을 설치합니다.</li>
          <li>아래 버튼을 누르고 화면의 QR 코드를 앱으로 찍습니다.</li>
          <li>앱에 뜬 6자리 코드를 입력하면 등록이 끝납니다.</li>
        </ol>
        {error && (
          <p role="alert" className={authErrorClass}>
            {error}
          </p>
        )}
        <button type="button" onClick={start} disabled={busy} className={authSubmitClass}>
          {busy ? "준비 중…" : "등록 시작"}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={confirm} className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800">
        {/* API가 만든 SVG 문서. 외부 주소가 아니라 data URL이라 next/image 최적화 대상이 아니다. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup.qrSvg)}`}
          alt="인증 앱 등록용 QR 코드"
          width={200}
          height={200}
          className="h-50 w-50"
        />
        <div className="w-full text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">QR을 찍을 수 없으면 앱에 직접 입력할 키</p>
          <p className="mt-1 break-all font-mono text-sm tracking-wider text-zinc-900 dark:text-zinc-100">
            {setup.secret.replace(/(.{4})/g, "$1 ").trim()}
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className={authErrorClass}>
          {error}
        </p>
      )}
      <div>
        <label htmlFor="otp-code" className={authLabelClass}>
          인증 앱의 6자리 코드
        </label>
        <input
          id="otp-code"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={7}
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className={authInputClass}
        />
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {setup.expiresInMinutes}분 안에 입력해주세요. 시간이 지나면 등록을 다시 시작합니다.
        </p>
      </div>
      <button type="submit" disabled={busy} className={authSubmitClass}>
        {busy ? "확인 중…" : "등록 확인"}
      </button>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className="text-xs text-zinc-500 hover:underline dark:text-zinc-400"
      >
        QR 다시 만들기
      </button>
    </form>
  );
}
