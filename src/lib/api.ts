export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details: unknown = null,
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
    signal: init.signal ?? AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new ApiError(response.status, error.message || error.error || `Request failed (${response.status})`, error)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}
export function json<T>(path: string, body: unknown, method = 'POST') {
  return api<T>(path, { method, body: JSON.stringify(body) })
}
export function errorMessage(err: unknown) {
  if (err instanceof ApiError) return err.message
  return 'Could not connect. Check your connection and try again.'
}
