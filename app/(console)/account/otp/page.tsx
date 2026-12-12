import type { Metadata } from "next";

import { OtpDisableForm } from "@/components/auth/otp-disable-form";
import { OtpSetup } from "@/components/auth/otp-setup";
import { getMe } from "@/lib/api/client";
import { formatDateTime } from "@/lib/format-date-time";

export const metadata: Metadata = { title: "2단계 인증" };

export default async function OtpPage() {
  const me = await getMe();

  return (
    <div className="max-w-md">
      <h1 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">2단계 인증(OTP)</h1>
      {me.otpSetupRequired && (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          오너 계정은 2단계 인증이 필요합니다. 등록을 마쳐야 다른 메뉴를 쓸 수 있습니다.
        </p>
      )}
      {me.otpEnabled ? (
        <>
          <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-300">
            등록돼 있습니다. 로그인할 때 비밀번호와 함께 인증 앱의 코드를 입력합니다.
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            최근 로그인 {me.lastLoginAt ? formatDateTime(me.lastLoginAt) : "없음"}
          </p>
          <OtpDisableForm isOwner={me.role === "owner"} />
        </>
      ) : (
        <>
          {!me.otpSetupRequired && (
            <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-300">
              선택 사항입니다. 등록하면 비밀번호가 새도 인증 앱 없이는 로그인할 수 없습니다.
            </p>
          )}
          <OtpSetup />
        </>
      )}
    </div>
  );
}
