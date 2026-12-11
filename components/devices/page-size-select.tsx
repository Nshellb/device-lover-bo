"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { SelectBox } from "@/components/ui/select-box";

export function PageSizeSelect({ value, options }: { value: number; options: number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(nextValue: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pageSize", nextValue);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <SelectBox
      className="flex items-center gap-2"
      label="페이지당"
      labelClassName=""
      value={String(value)}
      onChange={onChange}
      options={options.map((option) => ({ value: String(option), label: `${option}개씩 보기` }))}
    />
  );
}
