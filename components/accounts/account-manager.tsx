"use client";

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

function Badge({ tone, children }: { tone: "zinc" | "red" | "amber" | "blue"; children: React.ReactNode }) {
  const tones = {
    zinc: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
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

export function AccountManager({ initialAccounts }: { initialAccounts: ApiAdminAccount[] }) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [filter, setFilter] = useState<StatusFilter>("active");
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === "all" ? accounts : accounts.filter((account) => account.status === filter)),
    [accounts, filter],
  );

  function handleCreated(account: ApiAdminAccount) {
    setAccounts((prev) => [...prev, account]);
    setFilter((current) => (current === "disabled" ? "active" : current));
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
              {["아이디", "이름", "이메일", "권한", "상태", "마지막 로그인", "생성"].map((label) => (
                <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-zinc-600 dark:divide-zinc-800 dark:text-zinc-400">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-zinc-400">
                  해당하는 계정이 없습니다.
                </td>
              </tr>
            ) : (
              visible.map((account) => (
                <tr key={account.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                  <td className="px-4 py-3 font-mono text-zinc-900 dark:text-zinc-100">{account.loginId}</td>
                  <td className="px-4 py-3 text-zinc-900 dark:text-zinc-100">{account.name}</td>
                  <td className="px-4 py-3">{account.email ?? "-"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={account.role === "owner" ? "blue" : "zinc"}>{ROLE_LABELS[account.role]}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {account.status === "active" ? (
                        <Badge tone="zinc">활성</Badge>
                      ) : (
                        <Badge tone="red">비활성</Badge>
                      )}
                      {account.lockedUntil ? (
                        <Badge tone="red">잠김 ~{formatDateTime(account.lockedUntil).slice(11)}</Badge>
                      ) : null}
                      {account.mustChangePassword ? <Badge tone="amber">비밀번호 변경 대기</Badge> : null}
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
  const [copied, setCopied] = useState(false);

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
      const response = await fetch("/api/admin/accounts", {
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

  async function copyPassword() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.temporaryPassword);
      setCopied(true);
    } catch {
      setCopied(false);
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
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              <span className="font-mono font-semibold">{created.account.loginId}</span> 계정의 임시
              비밀번호입니다. 첫 로그인 때 새 비밀번호로 바꾸게 됩니다.
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800">
              <code className="flex-1 select-all font-mono text-base tracking-wider text-zinc-950 dark:text-zinc-50">
                {created.temporaryPassword}
              </code>
              <button type="button" onClick={copyPassword} className={secondaryButtonClass}>
                {copied ? "복사됨" : "복사"}
              </button>
            </div>
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              이 창을 닫으면 임시 비밀번호를 다시 볼 수 없습니다. 지금 전달하거나 복사해두세요.
            </p>
            <div className="flex justify-end">
              <button type="button" onClick={() => onClose(true)} className={primaryButtonClass}>
                확인
              </button>
            </div>
          </div>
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
