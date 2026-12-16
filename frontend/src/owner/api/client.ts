import { API_BASE_URL, TOKEN_KEY, USE_MOCK } from './config';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT';
  query?: Query;
  body?: unknown;
  formData?: FormData;
  headers?: Record<string, string>;
}

function buildPath(path: string, query?: Query): string {
  if (!query) return path;
  const qs = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

function errorMessage(data: unknown, fallback: string): string {
  const d = (data as { detail?: unknown })?.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d.length) return d.map((x) => (x as { msg?: string }).msg ?? '').filter(Boolean).join('، ');
  return fallback;
}

/** Single entry point for every network call. Switches between real backend and mock. */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method ?? 'GET';
  if (USE_MOCK) {
    const { mockHandle } = await import('../mock/mockServer');
    return mockHandle<T>(method, path, opts.query ?? {}, opts.body, opts.formData);
  }
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
  let token: string | null = null;
  try { token = localStorage.getItem(TOKEN_KEY); } catch { /* ignore */ }
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.formData) body = opts.formData;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(API_BASE_URL + buildPath(path, opts.query), { method, headers, body });
  } catch {
    throw new ApiError(0, 'تعذّر الاتصال بالخادم. تحقق من الشبكة أو من عنوان الخادم.');
  }
  let data: unknown = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(res.status, errorMessage(data, `خطأ من الخادم (${res.status})`));
  return data as T;
}
