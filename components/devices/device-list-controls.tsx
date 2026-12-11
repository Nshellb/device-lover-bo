"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { SelectBox } from "@/components/ui/select-box";
import type { ApiAdminDeviceSort } from "@/lib/api/types";

type SortOption = { value: ApiAdminDeviceSort; label: string };

export function DeviceListControls({
  sort,
  sortOptions,
  pageSize,
  pageSizeOptions,
}: {
  sort: ApiAdminDeviceSort;
  sortOptions: SortOption[];
  pageSize: number;
  pageSizeOptions: number[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(name: "sort" | "pageSize", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(name, value);
    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex items-center gap-2">
      <SelectBox
        aria-label="출시일 정렬"
        size="sm"
        value={sort}
        onChange={(value) => updateParam("sort", value)}
        options={sortOptions}
      />
      <SelectBox
        aria-label="페이지당 표시 개수"
        size="sm"
        value={String(pageSize)}
        onChange={(value) => updateParam("pageSize", value)}
        options={pageSizeOptions.map((option) => ({ value: String(option), label: `${option}개씩 보기` }))}
      />
    </div>
  );
}
