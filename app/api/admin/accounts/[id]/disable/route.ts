import { disableAdminAccount } from "@/lib/api/client";
import { routeErrorResponse } from "@/lib/api/route-error";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return Response.json(await disableAdminAccount(id));
  } catch (error) {
    return routeErrorResponse(error, "계정을 삭제하지 못했습니다.");
  }
}
