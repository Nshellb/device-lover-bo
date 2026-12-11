import { ApiRequestError, createAdminAccount, listAdminAccounts } from "@/lib/api/client";
import type { ApiCreateAdminAccountRequest } from "@/lib/api/types";

function errorResponse(error: unknown, fallback: string) {
  if (error instanceof ApiRequestError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  return Response.json({ error: { code: "internal_error", message: fallback } }, { status: 502 });
}

export async function GET() {
  try {
    return Response.json(await listAdminAccounts());
  } catch (error) {
    return errorResponse(error, "계정 목록을 불러오지 못했습니다.");
  }
}

export async function POST(request: Request) {
  const payload = (await request.json()) as ApiCreateAdminAccountRequest;
  try {
    return Response.json(await createAdminAccount(payload), { status: 201 });
  } catch (error) {
    return errorResponse(error, "계정을 만들지 못했습니다.");
  }
}
