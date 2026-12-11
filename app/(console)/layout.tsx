import { AppShell } from "@/components/layout/app-shell";

// 로그인 후 화면 공통 레이아웃. /login은 이 그룹 밖이라 헤더·사이드바 없이 뜬다.
export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
