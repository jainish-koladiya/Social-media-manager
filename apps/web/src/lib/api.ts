import { ApiErrorSchema, ERROR_CODES } from '@acs/contracts';

/** Set NEXT_PUBLIC_MOCK_API=true to run the UI on dummy data, without the API. */
export const MOCK_API = process.env.NEXT_PUBLIC_MOCK_API === 'true';

/** Error thrown for any non-2xx API response, carrying the API's error envelope. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Required by the API on paid POSTs; reuse the same key when retrying. */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

/**
 * Calls the API through the Next.js /api proxy (same origin, so the
 * session cookie is sent automatically).
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (MOCK_API) {
    // UI-only mode: dummy JSON served in the browser. The import is
    // dynamic, so mock code never ships in a normal build.
    const { mockApi } = await import('@/mocks/mock-api');
    return mockApi<T>(path, options);
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: 'same-origin',
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError(0, 'NETWORK', 'Cannot reach the server. Check your connection.');
  }

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = ApiErrorSchema.safeParse(payload);
    if (parsed.success) {
      const { code, message, details } = parsed.data.error;
      throw new ApiRequestError(response.status, code, message, details);
    }
    throw new ApiRequestError(response.status, ERROR_CODES.INTERNAL, 'Something went wrong.');
  }
  return payload as T;
}

export function isUnauthenticated(error: unknown): boolean {
  return error instanceof ApiRequestError && error.status === 401;
}

/** Field errors from a VALIDATION_FAILED response, keyed by field path. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError) || !Array.isArray(error.details)) return {};
  const result: Record<string, string> = {};
  for (const item of error.details as Array<{ path?: string; message?: string }>) {
    if (item.path && item.message && !result[item.path]) result[item.path] = item.message;
  }
  return result;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
