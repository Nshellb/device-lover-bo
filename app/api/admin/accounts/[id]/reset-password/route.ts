import { resetAdminAccountPassword } from "@/lib/api/client";
import { routeErrorResponse } from "@/lib/api/route-error";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    return Response.json(await resetAdminAccountPassword(id));
  } catch (error) {
    return routeErrorResponse(error, "비밀번호를 초기화하지 못했습니다.");
  }
}
