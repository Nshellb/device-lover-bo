import { updateAdminAccount } from "@/lib/api/client";
import { routeErrorResponse } from "@/lib/api/route-error";
import type { ApiUpdateAdminAccountRequest } from "@/lib/api/types";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payload = (await request.json()) as ApiUpdateAdminAccountRequest;
  try {
    return Response.json(await updateAdminAccount(id, payload));
  } catch (error) {
    return routeErrorResponse(error, "계정을 수정하지 못했습니다.");
  }
}
