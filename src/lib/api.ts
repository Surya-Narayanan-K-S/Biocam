// In-memory session bearer tokens (never persisted in localStorage/sessionStorage)
let userToken: string | null = null;
let adminToken: string | null = null;

export function setAuthToken(token: string | null) {
  userToken = token;
}

export function getAuthToken(): string | null {
  return userToken;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
  useAdminToken = false,
): Promise<T> {
  const headers = new Headers(options.headers);
  const activeToken = useAdminToken ? adminToken : userToken;
  if (activeToken) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }

  if (!res.ok) {
    const errMessage =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(errMessage);
  }

  return data as T;
}
