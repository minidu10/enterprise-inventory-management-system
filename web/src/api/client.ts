import type { AuthResponse } from './types'

// ---------- Auth token store (shared by the API client and React) ----------

const STORAGE_KEY = 'inventory.auth'
type Listener = () => void

function load(): AuthResponse | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const auth = JSON.parse(raw) as AuthResponse
    return new Date(auth.expiresAt) > new Date() ? auth : null
  } catch {
    return null
  }
}

let current = load()
const listeners = new Set<Listener>()

export const authStore = {
  get: () => current,
  set(auth: AuthResponse | null) {
    current = auth
    try {
      if (auth) localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage can be unavailable (private mode); the session then lasts until the tab closes.
    }
    listeners.forEach((l) => l())
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

// ---------- HTTP client ----------

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

interface ProblemDetails {
  title?: string
  detail?: string
  errors?: Record<string, string[]>
}

type QueryValue = string | number | boolean | null | undefined

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; query?: Record<string, QueryValue> } = {},
): Promise<T> {
  const url = new URL(`/api/v1${path}`, window.location.origin)
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  const auth = authStore.get()
  if (auth) headers.Authorization = `Bearer ${auth.accessToken}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (response.status === 401 && auth) authStore.set(null) // token expired -> back to login

  if (!response.ok) {
    let problem: ProblemDetails | null = null
    try {
      problem = (await response.json()) as ProblemDetails
    } catch {
      // not JSON
    }
    const validation = problem?.errors ? Object.values(problem.errors).flat().join(' ') : ''
    const message =
      validation ||
      problem?.detail ||
      problem?.title ||
      (response.status === 403 ? 'You do not have permission to do this.' : `Request failed (${response.status})`)
    throw new ApiError(response.status, message, problem?.errors)
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}
