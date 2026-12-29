import { clearAccessToken, getAccessToken } from "@/lib/auth-storage"
import { getApiBaseUrl } from "@/lib/env"
import type { ApiErrorBody, ApiErrorDetail } from "@/types/api"

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly details?: ApiErrorDetail[]

  constructor(
    status: number,
    message: string,
    code?: string,
    details?: ApiErrorDetail[],
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.details = details
  }
}

export const AUTH_LOGOUT_EVENT = "nara:auth-logout"

function isFormData(body: BodyInit | null | undefined): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as ApiErrorBody
    const rawDetails = body.error?.details
    const details = Array.isArray(rawDetails)
      ? rawDetails.map((item) => {
          const row = item as { path?: string; msg?: string; field?: string; message?: string }
          return {
            field: row.field ?? row.path,
            message: row.message ?? row.msg ?? "",
          }
        })
      : undefined
    const detailMessage = details?.find((item) => item.message)?.message
    const message =
      body.error?.code === "STORAGE_UNAVAILABLE" && detailMessage
        ? detailMessage
        : (body.error?.message ?? response.statusText)
    return new ApiError(response.status, message, body.error?.code, details)
  } catch {
    return new ApiError(response.status, response.statusText)
  }
}

function clearSessionOnUnauthorized(path: string, status: number) {
  if (status !== 401) {
    return
  }
  if (path.includes("/api/v1/auth/login")) {
    return
  }
  clearAccessToken()
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT))
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = getAccessToken()
  if (token) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  if (init.body && !isFormData(init.body) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
  })

  if (!response.ok) {
    clearSessionOnUnauthorized(path, response.status)
    throw await parseError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const api = {
  get<T>(path: string) {
    return request<T>(path, { method: "GET" })
  },

  post<T, B>(path: string, body?: B) {
    return request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  },

  patch<T, B>(path: string, body?: B) {
    return request<T>(path, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  },

  postForm<T>(path: string, formData: FormData) {
    return request<T>(path, {
      method: "POST",
      body: formData,
    })
  },

  delete<T>(path: string) {
    return request<T>(path, { method: "DELETE" })
  },

  async getBlob(path: string): Promise<Blob> {
    const headers = new Headers()
    const token = getAccessToken()
    if (token) {
      headers.set("Authorization", `Bearer ${token}`)
    }

    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: "GET",
      headers,
    })

    if (!response.ok) {
      clearSessionOnUnauthorized(path, response.status)
      throw await parseError(response)
    }

    return response.blob()
  },
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue
    }
    search.set(key, String(value))
  }
  const serialized = search.toString()
  return serialized ? `?${serialized}` : ""
}
