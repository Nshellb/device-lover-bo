import { ApiRequestError } from "@/lib/api/client";

// BFF Route Handler 공통: API 에러는 상태·코드·한국어 메시지를 그대로, 그 외는 502.
export function routeErrorResponse(error: unknown, fallbackMessage: string): Response {
  if (error instanceof ApiRequestError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  return Response.json(
    { error: { code: "internal_error", message: fallbackMessage } },
    { status: 502 },
  );
}
