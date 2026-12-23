import { accessToken, AuthRequiredError } from '../auth/token';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

/** A refused request: the HTTP status and the backend's error code (e.g. `HAPPENING_FULL`), if any. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly details: readonly string[];

  constructor(status: number, code: string | undefined, message: string, details: readonly string[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** The request never got an answer (offline, DNS, server unreachable). */
export class NetworkError extends Error {}

/** A request to the backend. */
export interface ApiRequest {
  readonly url: string;
  readonly method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** Sends an authenticated request and returns the parsed JSON body (undefined for empty answers). */
export async function apiRequest<T>({ url, method = 'GET', body, headers = {} }: ApiRequest): Promise<T> {
  const response = await apiResponse({ url, method, body, headers });
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Sends an authenticated request and returns the raw response; throws ApiError for refusals. */
export async function apiResponse({ url, method = 'GET', body, headers = {} }: ApiRequest): Promise<Response> {
  const token = await accessToken();
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${url}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new NetworkError('No connection to Oryo');
  }
  if (response.ok) return response;
  const error = (await response.json().catch(() => ({}))) as { error?: unknown; message?: unknown; details?: unknown };
  const code = typeof error.error === 'string' ? error.error : undefined;
  const message = Array.isArray(error.message) ? error.message.join(', ') : typeof error.message === 'string' ? error.message : response.statusText;
  if (response.status === 401) throw new AuthRequiredError(message);
  throw new ApiError(response.status, code, message, Array.isArray(error.details) ? error.details.map(String) : []);
}
