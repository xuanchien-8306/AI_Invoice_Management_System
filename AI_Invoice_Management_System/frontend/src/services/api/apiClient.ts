export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string;
  errors?: Record<string, string>;
  timestamp?: string;
}

export class ApiError extends Error {
  status: number;
  errorCode?: string;
  fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    errorCode?: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.errorCode = errorCode;
    this.fieldErrors = fieldErrors;
  }
}

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8080/api/v1';

const ACCESS_TOKEN_KEY = 'aims_access_token';
const REFRESH_TOKEN_KEY = 'aims_refresh_token';

export function getStoredAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function storeTokens(accessToken: string, refreshToken: string): void {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearStoredTokens(): void {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

let refreshInFlight: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        clearStoredTokens();
        return null;
      }
      const json = (await res.json()) as ApiResponse<{
        accessToken: string;
        refreshToken: string;
      }>;
      if (json.success && json.data?.accessToken) {
        storeTokens(json.data.accessToken, json.data.refreshToken);
        return json.data.accessToken;
      }
      clearStoredTokens();
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function getFriendlyStatusMessage(status: number): string {
  switch (status) {
    case 401:
      return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.';
    case 403:
      return 'Bạn không có quyền truy cập chức năng hoặc dữ liệu này.';
    case 404:
      return 'Không tìm thấy dữ liệu hoặc endpoint API tương ứng. Hãy kiểm tra Backend đã khởi động lại bản mới nhất chưa.';
    case 500:
      return 'Hệ thống gặp sự cố xử lý ở máy chủ. Vui lòng thử lại sau.';
    default:
      return `Yêu cầu thất bại (HTTP ${status})`;
  }
}

function canSafelyRetryAfterRefresh(options: RequestInit): boolean {
  const method = (options.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return true;
  const headers = options.headers as Record<string, string> | undefined;
  if (!headers) return false;
  return Object.keys(headers).some((k) => k.toLowerCase() === 'idempotency-key');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, headers: customHeaders, ...rest } = options;

  const isFormData = rest.body instanceof FormData;
  const buildHeaders = (token: string | null): HeadersInit => ({
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token && !skipAuth ? { Authorization: `Bearer ${token}` } : {}),
    ...(customHeaders as Record<string, string> | undefined),
  });

  let token = getStoredAccessToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: buildHeaders(token),
    });
  } catch {
    throw new ApiError(
      0,
      'Không thể kết nối tới máy chủ Backend (http://localhost:8080). Vui lòng kiểm tra Backend đã chạy chưa.',
      'NETWORK_ERROR'
    );
  }

  if (res.status === 401 && !skipAuth && getStoredRefreshToken()) {
    const newToken = await tryRefreshAccessToken();
    if (newToken && canSafelyRetryAfterRefresh(rest)) {
      token = newToken;
      res = await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        credentials: 'include',
        headers: buildHeaders(token),
      });
    }
  }

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await res.json()) as ApiResponse<T>;
  } catch {
    payload = null;
  }

  if (!res.ok || !payload?.success) {
    const method = (rest.method ?? 'GET').toUpperCase();
    // Safe developer diagnostics (never logs tokens, credentials, or request payloads)
    console.error(`[AIMS API] ${method} ${path} -> HTTP ${res.status}`, payload?.errorCode ?? '');
    throw new ApiError(
      res.status,
      payload?.message || getFriendlyStatusMessage(res.status),
      payload?.errorCode,
      payload?.errors
    );
  }

  return payload.data;
}
