import { cookies } from "next/headers";

import { toKoreanErrorMessage } from "@/lib/api/error-messages";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session";
import type {
  ApiAdminAccount,
  ApiAdminBrand,
  ApiAdminDeviceSearchField,
  ApiAdminDeviceSort,
  ApiCamera,
  ApiCameraListResponse,
  ApiCameraSeries,
  ApiCatalogBrand,
  ApiAdminAuditEvent,
  ApiDeviceDetail,
  ApiDeviceListResponse,
  ApiErrorEnvelope,
  ApiPublicationStatus,
  ApiSoftwareVersion,
  ApiWirelessTechnology,
} from "@/lib/api/types";

// Server-only: Server Components read data from the Rust API over the internal URL,
// forwarding the session cookie's AT. Client components call the API directly with
// lib/api/browser.ts (API_BASE_URL here vs NEXT_PUBLIC_API_BASE_URL there).
const API_BASE_URL = process.env.API_BASE_URL ?? "http://127.0.0.1:4040";

export class ApiRequestError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

function buildUrl(path: string, params?: Record<string, string | undefined>): URL {
  const url = new URL(path, API_BASE_URL);

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined) url.searchParams.set(key, value);
  }

  return url;
}

// 서버 렌더링 요청은 BO 서버 IP 하나로 모이므로 API의 IP별 요청 수 제한에서 빠지도록
// 내부 키를 싣는다(API의 INTERNAL_API_KEY와 같은 값, 서버 전용 — NEXT_PUBLIC_ 금지).
const INTERNAL_HEADERS: Record<string, string> = process.env.INTERNAL_API_KEY
  ? { "x-internal-key": process.env.INTERNAL_API_KEY }
  : {};

// proxy가 만료 임박 AT를 API refresh로 먼저 갱신시키므로 여기서는 쿠키의 AT를 그대로 싣기만 한다.
async function authorizationHeader(): Promise<Record<string, string>> {
  const accessToken = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  return accessToken ? { authorization: `Bearer ${accessToken}` } : {};
}

// 관리자 조회는 캐시하지 않는다(Next fetch 캐시 포함). 방금 저장한 내용이 바로 보여야 하고,
// API도 관리자 응답에 Cache-Control: no-store를 준다(device-lover-api/docs/caching.md).
async function apiFetch<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  const url = buildUrl(path, params);
  const authorization = await authorizationHeader();
  // 조회만 한다. 변경은 브라우저가 API를 직접 부른다(감사 기록의 IP·UA도 브라우저 것).
  const response = await fetch(url, {
    cache: "no-store",
    headers: { ...INTERNAL_HEADERS, ...authorization },
  });

  if (!response.ok) {
    await throwApiRequestError(path, response);
  }

  return response.json() as Promise<T>;
}


async function throwApiRequestError(path: string, response: Response): Promise<never> {
  let code = "unknown_error";
  let message = `API request to ${path} failed with status ${response.status}`;

  try {
    const body = (await response.json()) as ApiErrorEnvelope;
    code = body.error?.code ?? code;
    message = body.error?.message ?? message;
  } catch {
    // Non-JSON error body (e.g. 408 timeout) — keep the default message.
  }

  throw new ApiRequestError(response.status, code, toKoreanErrorMessage(code, message));
}

// Admin reads bypass the public "is this ready to show?" gate, so drafts and
// archived devices are visible too — device-lover-web's endpoints never show
// these. Like every read here they skip the response cache (see apiFetch).
export async function listAdminDevices(
  params: {
    q?: string;
    searchField?: ApiAdminDeviceSearchField;
    brand?: string;
    publicationStatus?: ApiPublicationStatus;
    sort?: ApiAdminDeviceSort;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<ApiDeviceListResponse> {
  return apiFetch<ApiDeviceListResponse>(
    "/api/v1/admin/devices",
    {
      q: params.q || undefined,
      search_field: params.searchField,
      brand: params.brand,
      publication_status: params.publicationStatus,
      sort: params.sort,
      page: params.page?.toString(),
      page_size: params.pageSize?.toString(),
    },
  );
}

export async function listAdminDeviceBrands(): Promise<ApiCatalogBrand[]> {
  return apiFetch<ApiCatalogBrand[]>("/api/v1/admin/device-brands");
}

export async function listAdminCameras(
  params: { q?: string; series?: ApiCameraSeries; page?: number; pageSize?: number } = {},
): Promise<ApiCameraListResponse> {
  return apiFetch<ApiCameraListResponse>(
    "/api/v1/admin/cameras",
    {
      q: params.q || undefined,
      series: params.series,
      page: params.page?.toString(),
      page_size: params.pageSize?.toString(),
    },
  );
}

export async function getAdminDeviceById(id: string): Promise<ApiDeviceDetail | null> {
  try {
    return await apiFetch<ApiDeviceDetail>(`/api/v1/devices/by-id/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

// Exact slug match only, any publication status — powers the /{slug}/edit
// shortcut route, which (unlike the public identifier resolver) must also
// find drafts and archived devices.
export async function getAdminDeviceBySlug(slug: string): Promise<ApiDeviceDetail | null> {
  try {
    return await apiFetch<ApiDeviceDetail>(`/api/v1/devices/by-slug/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Accepts either the device's internal id or its slug — the edit routes take
// either one interchangeably, so callers don't need to know which they have.
export async function getAdminDeviceByIdOrSlug(value: string): Promise<ApiDeviceDetail | null> {
  return UUID_PATTERN.test(value) ? getAdminDeviceById(value) : getAdminDeviceBySlug(value);
}

// Full, unfiltered brand roster (unlike listAdminDeviceBrands, which only
// returns brands that already have a smartphone) — for the brand management
// page and the device/camera form's brand dropdown.
export async function listAdminBrands(): Promise<ApiAdminBrand[]> {
  return apiFetch<ApiAdminBrand[]>("/api/v1/brands");
}

export async function listWirelessTechnologies(): Promise<ApiWirelessTechnology[]> {
  return apiFetch<ApiWirelessTechnology[]>("/api/v1/wireless-technologies");
}

export async function listSoftwareVersions(): Promise<ApiSoftwareVersion[]> {
  return apiFetch<ApiSoftwareVersion[]>("/api/v1/software-versions");
}

export async function getAdminCameraById(id: string): Promise<ApiCamera | null> {
  try {
    return await apiFetch<ApiCamera>(`/api/v1/cameras/by-id/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

// BO 계정 관리(owner 전용). editor 토큰이면 API가 403을 준다.
export async function listAdminAccounts(): Promise<ApiAdminAccount[]> {
  return apiFetch<ApiAdminAccount[]>("/api/v1/admin/accounts");
}

export const AUDIT_PAGE_SIZE = 50;

export async function listAdminAuditEvents(params: {
  targetId?: string;
  before?: string;
}): Promise<ApiAdminAuditEvent[]> {
  return apiFetch<ApiAdminAuditEvent[]>(
    "/api/v1/admin/audit-events",
    { targetId: params.targetId, before: params.before, limit: String(AUDIT_PAGE_SIZE) },
  );
}

export type ApiAdminMe = {
  id: string;
  loginId: string;
  name: string;
  email: string | null;
  role: "owner" | "editor";
  mustChangePassword: boolean;
  otpEnabled: boolean;
  otpSetupRequired: boolean;
  sessionStartedAt: string;
  lastLoginAt: string | null;
};

export async function getMe(): Promise<ApiAdminMe> {
  return apiFetch<ApiAdminMe>("/api/v1/admin/me");
}
