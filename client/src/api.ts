// Every request to our Node server goes through this file.

async function request<T>(method: string, path: string, body?: object | Blob): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': body instanceof Blob ? body.type : 'application/json' },
      body: body instanceof Blob ? body : body && JSON.stringify(body),
    })
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.')
  }

  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // Not JSON: the server is probably down and a proxy answered instead.
  }
  if (!response.ok) throw new Error(data?.error ?? 'The server is not responding. Try again in a moment.')
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = void>(path: string, body: object | Blob = {}) => request<T>('POST', path, body),
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong'
}
