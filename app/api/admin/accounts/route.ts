import { createAdminAccount, listAdminAccounts } from "@/lib/api/client";
import { routeErrorResponse } from "@/lib/api/route-error";
import type { ApiCreateAdminAccountRequest } from "@/lib/api/types";

export async function GET() {
  try {
    return Response.json(await listAdminAccounts());
  } catch (error) {
    return routeErrorResponse(error, "계정 목록을 불러오지 못했습니다.");
  }
}

export async function POST(request: Request) {
  const payload = (await request.json()) as ApiCreateAdminAccountRequest;
  try {
    return Response.json(await createAdminAccount(payload), { status: 201 });
  } catch (error) {
    return routeErrorResponse(error, "계정을 만들지 못했습니다.");
  }
}
