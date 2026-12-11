const formatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** ISO 시각 → "2026-12-12 09:32"(한국 시간) */
export function formatDateTime(iso: string): string {
  return formatter.format(new Date(iso));
}
