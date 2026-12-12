"use client";

import { adminFetch } from "@/lib/api/browser";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Toast } from "@/components/ui/confirm-dialog";
import { SelectBox, type SelectOption } from "@/components/ui/select-box";
import { formatDateTime } from "@/lib/format-date-time";
import type {
  ApiAdminAccount,
  ApiAdminRole,
  ApiCreatedAdminAccount,
} from "@/lib/api/types";

type StatusFilter = "active" | "disabled" | "all";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "active", label: "활성" },
  { value: "disabled", label: "비활성" },
  { value: "all", label: "전체" },
];

export const ROLE_LABELS: Record<ApiAdminRole, string> = {
  owner: "오너",
  editor: "편집자",
};

const ROLE_OPTIONS: readonly SelectOption<ApiAdminRole>[] = [
  { value: "editor", label: "편집자 — 카탈로그 편집" },
  { value: "owner", label: "오너 — 계정 관리 + 카탈로그 편집" },
];

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100";
const labelClass = "mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400";
const errorClass =
  "rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400";
const primaryButtonClass =
  "rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50";
const secondaryButtonClass =
  "rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300";

function Badge({ tone, children }: { tone: "zinc" | "green" | "red" | "amber" | "blue"; children: React.ReactNode }) {
  const tones = {
    zinc: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
    green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    red: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400",
    amber: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  };
  return (
    <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function AccountManager({
  initialAccounts,
  currentAdminId,
}: {
  initialAccounts: ApiAdminAccount[];
  currentAdminId: string;
}) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [filter, setFilter] = useState<StatusFilter>("active");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApiAdminAccount | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === "all" ? accounts : accounts.filter((account) => account.status === filter)),
    [accounts, filter],
  );

  function handleCreated(account: ApiAdminAccount) {
    setAccounts((prev) => [...prev, account]);
    setFilter((current) => (current === "disabled" ? "active" : current));
  }

  function handleUpdated(account: ApiAdminAccount) {
    setAccounts((prev) => prev.map((existing) => (existing.id === account.id ? account : existing)));
    setEditing((current) => (current?.id === account.id ? account : current));
  }

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2500);
  }

  return (
    <div className="flex flex-col gap-4">
      {toast ? <Toast message={toast} /> : null}
      {creating ? (
        <CreateAccountDialog
          onCreated={handleCreated}
          onClose={(created) => {
            setCreating(false);
            if (created) showToast("계정을 만들었습니다");
          }}
        />
      ) : null}

      {editing ? (
        <EditAccountDialog
          account={editing}
          isSelf={editing.id === currentAdminId}
          onUpdated={handleUpdated}
          onToast={showToast}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <div className="flex items-center justify-between">
        <div role="tablist" aria-label="계정 상태" className="flex gap-1">
          {STATUS_FILTERS.map((option) => {
            const count =
              option.value === "all"
                ? accounts.length
                : accounts.filter((account) => account.status === option.value).length;
            const selected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(option.value)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  selected
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                {option.label} {count}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => setCreating(true)} className={primaryButtonClass}>
          + 계정 추가
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[960px] text-left text-sm">
          <caption className="sr-only">BO 계정 목록</caption>
          <thead className="bg-zinc-50 text-xs font-semibold text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              {["아이디", "이름", "이메일", "권한", "상태", "마지막 로그인", "생성", ""].map((label) => (
                <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-zinc-600 dark:divide-zinc-800 dark:text-zinc-400">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-zinc-400">
                  해당하는 계정이 없습니다.
                </td>
              </tr>
            ) : (
              visible.map((account) => (
                <tr key={account.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                  <td className="px-4 py-3 font-mono text-zinc-900 dark:text-zinc-100">
                    {account.loginId}
                    {account.id === currentAdminId ? (
                      <span className="ml-1 font-sans text-xs text-zinc-400">(나)</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-zinc-900 dark:text-zinc-100">{account.name}</td>
                  <td className="px-4 py-3">{account.email ?? "-"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={account.role === "owner" ? "blue" : "zinc"}>{ROLE_LABELS[account.role]}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {account.status === "active" ? (
                        <Badge tone="green">활성</Badge>
                      ) : (
                        <Badge tone="red">비활성</Badge>
                      )}
                      {account.lockedUntil ? (
                        <Badge tone="red">잠김 ~{formatDateTime(account.lockedUntil).slice(11)}</Badge>
                      ) : null}
                      {account.mustChangePassword ? <Badge tone="amber">비밀번호 변경 대기</Badge> : null}
                      {account.otpEnabled ? (
                        <Badge tone="blue">OTP</Badge>
                      ) : account.role === "owner" && account.status === "active" ? (
                        <Badge tone="amber">OTP 등록 대기</Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {account.lastLoginAt ? formatDateTime(account.lastLoginAt) : "없음"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDateTime(account.createdAt).slice(0, 10)}
                    {account.createdByLoginId ? (
                      <span className="ml-1 text-xs text-zinc-400">by {account.createdByLoginId}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setEditing(account)}
                      className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-zinc-50"
                    >
                      관리
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CreateAccountDialog({
  onCreated,
  onClose,
}: {
  onCreated: (account: ApiAdminAccount) => void;
  onClose: (created: boolean) => void;
}) {
  const [loginId, setLoginId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ApiAdminRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<ApiCreatedAdminAccount | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const normalizedLoginId = loginId.trim().toLowerCase();
    if (!/^[a-z0-9]{4,32}$/.test(normalizedLoginId)) {
      setError("아이디는 영문 소문자·숫자 4~32자여야 합니다.");
      return;
    }
    if (!name.trim()) {
      setError("이름을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await adminFetch("/api/v1/admin/accounts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          loginId: normalizedLoginId,
          name: name.trim(),
          email: email.trim() || null,
          role,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message ?? "계정을 만들지 못했습니다.");
        return;
      }
      const result = body as ApiCreatedAdminAccount;
      setCreated(result);
      onCreated(result.account);
    } catch {
      setError("계정을 만들지 못했습니다. 네트워크 상태를 확인해주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-account-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-zinc-900"
      >
        <h2 id="create-account-title" className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          {created ? "계정을 만들었습니다" : "계정 추가"}
        </h2>

        {created ? (
          <TemporaryPasswordPanel
            loginId={created.account.loginId}
            temporaryPassword={created.temporaryPassword}
            intro="계정의 임시 비밀번호입니다. 첫 로그인 때 새 비밀번호로 바꾸게 됩니다."
            onDone={() => onClose(true)}
          />
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
            {error ? (
              <p role="alert" className={errorClass}>
                {error}
              </p>
            ) : null}
            <div>
              <label htmlFor="account-login-id" className={labelClass}>
                아이디
              </label>
              <input
                id="account-login-id"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                maxLength={32}
                value={loginId}
                onChange={(event) => setLoginId(event.target.value)}
                className={`${inputClass} font-mono`}
              />
              <p className="mt-1 text-xs text-zinc-400">영문 소문자·숫자 4~32자</p>
            </div>
            <div>
              <label htmlFor="account-name" className={labelClass}>
                이름
              </label>
              <input
                id="account-name"
                required
                maxLength={50}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="account-email" className={labelClass}>
                이메일 (선택)
              </label>
              <input
                id="account-email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClass}
              />
            </div>
            <SelectBox<ApiAdminRole>
              label="권한"
              options={ROLE_OPTIONS}
              value={role}
              onChange={setRole}
              required
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => onClose(false)} className={secondaryButtonClass}>
                취소
              </button>
              <button type="submit" disabled={submitting} className={primaryButtonClass}>
                {submitting ? "만드는 중…" : "만들기"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function TemporaryPasswordPanel({
  loginId,
  temporaryPassword,
  intro,
  onDone,
}: {
  loginId: string;
  temporaryPassword: string;
  intro: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        <span className="font-mono font-semibold">{loginId}</span> {intro}
      </p>
      <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800">
        <code
          data-temporary-password
          className="flex-1 select-all font-mono text-base tracking-wider text-zinc-950 dark:text-zinc-50"
        >
          {temporaryPassword}
        </code>
        <button type="button" onClick={copyPassword} className={secondaryButtonClass}>
          {copied ? "복사됨" : "복사"}
        </button>
      </div>
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
        이 창을 닫으면 임시 비밀번호를 다시 볼 수 없습니다. 지금 전달하거나 복사해두세요.
      </p>
      <div className="flex justify-end">
        <button type="button" onClick={onDone} className={primaryButtonClass}>
          확인
        </button>
      </div>
    </div>
  );
}

function EditAccountDialog({
  account,
  isSelf,
  onUpdated,
  onToast,
  onClose,
}: {
  account: ApiAdminAccount;
  isSelf: boolean;
  onUpdated: (account: ApiAdminAccount) => void;
  onToast: (message: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(account.name);
  const [email, setEmail] = useState(account.email ?? "");
  const [role, setRole] = useState<ApiAdminRole>(account.role);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingDisable, setConfirmingDisable] = useState(false);
  const [confirmingOtpReset, setConfirmingOtpReset] = useState(false);
  const isDisabled = account.status === "disabled";
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  const roleChanged = role !== account.role;

  async function request<T>(url: string, init: RequestInit, fallback: string): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      const response = await adminFetch(url, init);
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.error?.message ?? fallback);
        return null;
      }
      return body as T;
    } catch {
      setError(`${fallback} 네트워크 상태를 확인해주세요.`);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError("이름을 입력해주세요.");
      return;
    }
    const updated = await request<ApiAdminAccount>(
      `/api/v1/admin/accounts/${account.id}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), role }),
      },
      "계정을 수정하지 못했습니다.",
    );
    if (updated) {
      onUpdated(updated);
      onToast(roleChanged ? "저장했습니다. 이 계정은 다시 로그인해야 합니다." : "저장했습니다");
      onClose();
    }
  }

  async function handleUnlock() {
    const updated = await request<ApiAdminAccount>(
      `/api/v1/admin/accounts/${account.id}/unlock`,
      { method: "POST" },
      "잠금을 해제하지 못했습니다.",
    );
    if (updated) {
      onUpdated(updated);
      onToast("잠금을 해제했습니다");
    }
  }

  async function handleDisable() {
    setConfirmingDisable(false);
    const updated = await request<ApiAdminAccount>(
      `/api/v1/admin/accounts/${account.id}/disable`,
      { method: "POST" },
      "계정을 삭제하지 못했습니다.",
    );
    if (updated) {
      onUpdated(updated);
      onToast("계정을 삭제했습니다. '비활성' 탭에서 다시 활성화할 수 있습니다.");
      onClose();
    }
  }

  async function handleEnable() {
    const updated = await request<ApiAdminAccount>(
      `/api/v1/admin/accounts/${account.id}/enable`,
      { method: "POST" },
      "계정을 다시 활성화하지 못했습니다.",
    );
    if (updated) {
      onUpdated(updated);
      onToast("계정을 다시 활성화했습니다");
      onClose();
    }
  }

  async function handleOtpReset() {
    setConfirmingOtpReset(false);
    const updated = await request<ApiAdminAccount>(
      `/api/v1/admin/accounts/${account.id}/otp/reset`,
      { method: "POST" },
      "2단계 인증을 초기화하지 못했습니다.",
    );
    if (updated) {
      onUpdated(updated);
      onToast(
        updated.role === "owner"
          ? "2단계 인증을 초기화했습니다. 다음 로그인 때 다시 등록하게 됩니다."
          : "2단계 인증을 초기화했습니다. 이제 비밀번호만으로 로그인합니다.",
      );
    }
  }

  async function handleReset() {
    setConfirmingReset(false);
    const result = await request<{ temporaryPassword: string }>(
      `/api/v1/admin/accounts/${account.id}/reset-password`,
      { method: "POST" },
      "비밀번호를 초기화하지 못했습니다.",
    );
    if (result) {
      setTemporaryPassword(result.temporaryPassword);
      onUpdated({ ...account, mustChangePassword: true, lockedUntil: null });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-account-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-zinc-900"
      >
        <h2 id="edit-account-title" className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
          {temporaryPassword ? "비밀번호를 초기화했습니다" : "계정 관리"}
          {!temporaryPassword ? (
            <span className="ml-2 font-mono text-sm font-normal text-zinc-500">{account.loginId}</span>
          ) : null}
        </h2>
        {!temporaryPassword ? (
          <Link
            href={`/accounts/history?targetId=${account.id}`}
            className="mt-1 inline-block text-xs text-blue-600 hover:underline dark:text-blue-400"
          >
            이 계정의 변경 기록
          </Link>
        ) : null}

        {isDisabled && !temporaryPassword ? (
          <div className="mt-4 flex flex-col gap-4">
            {error ? (
              <p role="alert" className={errorClass}>
                {error}
              </p>
            ) : null}
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              삭제(비활성화)된 계정입니다
              {account.disabledAt ? ` · ${formatDateTime(account.disabledAt)}` : ""}
              {account.disabledByLoginId ? ` · by ${account.disabledByLoginId}` : ""}. 로그인할 수 없습니다.
            </p>
            <p className="text-xs text-zinc-400">
              다시 활성화하면 기존 비밀번호로 로그인할 수 있습니다. 오래 쉬던 계정이면 활성화한 뒤 비밀번호
              초기화를 권장합니다.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className={secondaryButtonClass}>
                닫기
              </button>
              <button type="button" onClick={handleEnable} disabled={busy} className={primaryButtonClass}>
                다시 활성화
              </button>
            </div>
          </div>
        ) : temporaryPassword ? (
          <TemporaryPasswordPanel
            loginId={account.loginId}
            temporaryPassword={temporaryPassword}
            intro="계정의 새 임시 비밀번호입니다. 이 계정은 로그아웃됐고, 다음 로그인 때 비밀번호를 바꾸게 됩니다."
            onDone={onClose}
          />
        ) : (
          <>
            <form onSubmit={handleSave} className="mt-4 flex flex-col gap-4">
              {error ? (
                <p role="alert" className={errorClass}>
                  {error}
                </p>
              ) : null}
              <div>
                <label htmlFor="edit-account-name" className={labelClass}>
                  이름
                </label>
                <input
                  id="edit-account-name"
                  required
                  maxLength={50}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="edit-account-email" className={labelClass}>
                  이메일 (선택, 비우면 삭제)
                </label>
                <input
                  id="edit-account-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <SelectBox<ApiAdminRole>
                  label="권한"
                  options={ROLE_OPTIONS}
                  value={role}
                  onChange={setRole}
                  disabled={isSelf}
                />
                {isSelf ? (
                  <p className="mt-1 text-xs text-zinc-400">본인 계정의 권한은 바꿀 수 없습니다.</p>
                ) : roleChanged ? (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    권한을 바꾸면 이 계정의 로그인이 모두 종료됩니다.
                  </p>
                ) : null}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className={secondaryButtonClass}>
                  닫기
                </button>
                <button type="submit" disabled={busy} className={primaryButtonClass}>
                  저장
                </button>
              </div>
            </form>

            <div className="mt-6 flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              {account.lockedUntil ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">
                    로그인 실패로 {formatDateTime(account.lockedUntil).slice(11)}까지 잠겨 있습니다.
                  </p>
                  <button type="button" onClick={handleUnlock} disabled={busy} className={secondaryButtonClass}>
                    잠금 해제
                  </button>
                </div>
              ) : null}
              {isSelf ? (
                <p className="text-xs text-zinc-400">본인 비밀번호는 상단의 &apos;비밀번호 변경&apos;에서 바꿀 수 있습니다. 본인 계정은 삭제할 수 없습니다.</p>
              ) : confirmingReset ? (
                <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/30">
                  <p className="text-sm text-red-700 dark:text-red-400">
                    새 임시 비밀번호를 발급합니다. 이 계정은 바로 로그아웃되고 기존 비밀번호로는 로그인할 수 없습니다.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setConfirmingReset(false)} className={secondaryButtonClass}>
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={busy}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      초기화
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">비밀번호를 잊었다면 임시 비밀번호를 새로 발급합니다.</p>
                  <button type="button" onClick={() => setConfirmingReset(true)} className={secondaryButtonClass}>
                    비밀번호 초기화
                  </button>
                </div>
              )}
              {isSelf || !account.otpEnabled ? null : confirmingOtpReset ? (
                <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/30">
                  <p className="text-sm text-red-700 dark:text-red-400">
                    이 계정의 OTP와 복구 코드를 지웁니다. 바로 로그아웃되고, 다음 로그인은 비밀번호만으로
                    됩니다{account.role === "owner" ? "(오너는 로그인 직후 다시 등록)" : ""}. 휴대폰을 잃어버린
                    경우에만 쓰고, 본인 확인을 먼저 해주세요.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setConfirmingOtpReset(false)} className={secondaryButtonClass}>
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleOtpReset}
                      disabled={busy}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      초기화
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">휴대폰을 잃어버렸다면 2단계 인증을 초기화합니다.</p>
                  <button type="button" onClick={() => setConfirmingOtpReset(true)} className={secondaryButtonClass}>
                    OTP 초기화
                  </button>
                </div>
              )}
              {isSelf ? null : confirmingDisable ? (
                <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/30">
                  <p className="text-sm text-red-700 dark:text-red-400">
                    <span className="font-mono font-semibold">{account.loginId}</span> 계정을 삭제합니다. 바로
                    로그아웃되고 로그인할 수 없습니다. 기록은 남고 &apos;비활성&apos; 탭에서 다시 활성화할 수
                    있습니다.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setConfirmingDisable(false)} className={secondaryButtonClass}>
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleDisable}
                      disabled={busy}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      삭제
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">더 이상 쓰지 않는 계정을 삭제합니다.</p>
                  <button
                    type="button"
                    onClick={() => setConfirmingDisable(true)}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    계정 삭제
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
