import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { AUDIT_PAGE_SIZE, listAdminAuditEvents } from "@/lib/api/client";
import type { ApiAdminAuditAction, ApiAdminAuditEvent } from "@/lib/api/types";
import { ACCESS_TOKEN_COOKIE, readAccessTokenClaims } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format-date-time";

export const metadata: Metadata = { title: "BO 계정 변경 기록" };

const ACTION_LABELS: Record<ApiAdminAuditAction, string> = {
  account_created: "계정 생성",
  account_updated: "정보 수정",
  password_reset: "비밀번호 초기화",
  account_unlocked: "잠금 해제",
  account_disabled: "계정 삭제",
  account_enabled: "다시 활성화",
  account_recovered: "콘솔 복구",
  otp_reset: "2단계 인증 초기화",
};

const ROLE_LABELS: Record<string, string> = { owner: "오너", editor: "편집자" };
const FIELD_LABELS: Record<string, string> = { name: "이름", email: "이메일", role: "권한" };

function displayValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "없음";
  if (field === "role") return ROLE_LABELS[String(value)] ?? String(value);
  return String(value);
}

function describe(event: ApiAdminAuditEvent): string {
  const detail = event.detail;
  switch (event.action) {
    case "account_created":
      return [displayValue("role", detail.role), detail.name, detail.email].filter(Boolean).join(" · ");
    case "account_updated": {
      const changes = (detail.changes ?? {}) as Record<string, { from: unknown; to: unknown }>;
      return Object.entries(changes)
        .map(
          ([field, change]) =>
            `${FIELD_LABELS[field] ?? field}: ${displayValue(field, change.from)} → ${displayValue(field, change.to)}`,
        )
        .join(", ");
    }
    case "account_unlocked":
      return detail.wasLocked ? "잠겨 있던 계정" : "잠기지 않은 상태(실패 기록만 초기화)";
    case "account_recovered":
      return detail.madeOwner
        ? `오너로 변경(이전: ${displayValue("role", detail.roleBefore)}), 임시 비밀번호 발급`
        : "임시 비밀번호 발급";
    case "password_reset":
      return "임시 비밀번호 발급, 로그인 종료";
    case "account_disabled":
      return "로그인 종료, 로그인 불가";
    case "otp_reset":
      return detail.wasEnabled ? "OTP 삭제, 로그인 종료" : "등록 전 상태(로그인만 종료)";
    default:
      return "";
  }
}

export default async function AccountHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ targetId?: string; before?: string }>;
}) {
  const claims = readAccessTokenClaims((await cookies()).get(ACCESS_TOKEN_COOKIE)?.value);
  if (claims?.role !== "owner") {
    return (
      <p className="rounded-lg border border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        계정 변경 기록은 오너 권한이 있는 계정만 볼 수 있습니다.
      </p>
    );
  }

  const { targetId, before } = await searchParams;
  const events = await listAdminAuditEvents({ targetId, before });
  const targetLoginId = targetId ? events[0]?.targetLoginId : undefined;
  const nextBefore = events.length === AUDIT_PAGE_SIZE ? events[events.length - 1].id : null;
  const query = (params: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const text = search.toString();
    return text ? `?${text}` : "";
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            계정 변경 기록
            {targetId ? (
              <span className="ml-2 font-mono text-sm font-normal text-zinc-500">{targetLoginId ?? ""}</span>
            ) : null}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            누가 언제 어떤 계정을 만들고, 바꾸고, 삭제했는지 남습니다. 기록은 고치거나 지울 수 없습니다.
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          {targetId ? (
            <Link href="/accounts/history" className="text-blue-600 hover:underline dark:text-blue-400">
              전체 기록
            </Link>
          ) : null}
          <Link href="/accounts" className="text-blue-600 hover:underline dark:text-blue-400">
            계정 관리로
          </Link>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              {["시각", "작업", "대상", "내용", "처리자", "IP"].map((label) => (
                <th key={label} className="whitespace-nowrap px-4 py-2.5 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-zinc-600 dark:divide-zinc-800 dark:text-zinc-300">
            {events.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-400">
                  기록이 없습니다.
                </td>
              </tr>
            ) : (
              events.map((event) => (
                <tr key={event.id} data-audit-event={event.action}>
                  <td className="whitespace-nowrap px-4 py-3">{formatDateTime(event.createdAt)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                    {ACTION_LABELS[event.action] ?? event.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono">
                    <Link
                      href={`/accounts/history${query({ targetId: event.targetId })}`}
                      className="hover:underline"
                    >
                      {event.targetLoginId}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{describe(event)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono">
                    {event.actorLoginId ?? <span className="font-sans text-zinc-400">서버 콘솔</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-zinc-400">{event.ip ?? "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex justify-center gap-4 text-sm">
        {before ? (
          <Link
            href={`/accounts/history${query({ targetId })}`}
            className="text-blue-600 hover:underline dark:text-blue-400"
          >
            최신 기록부터
          </Link>
        ) : null}
        {nextBefore ? (
          <Link
            href={`/accounts/history${query({ targetId, before: nextBefore })}`}
            className="text-blue-600 hover:underline dark:text-blue-400"
          >
            이전 기록 더 보기
          </Link>
        ) : null}
      </div>
    </div>
  );
}
