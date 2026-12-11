import { enableAdminAccount } from "@/lib/api/client";
import { routeErrorResponse } from "@/lib/api/route-error";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return Response.json(await enableAdminAccount(id));
  } catch (error) {
    return routeErrorResponse(error, "계정을 다시 활성화하지 못했습니다.");
  }
}
