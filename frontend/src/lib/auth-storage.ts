const ACCESS_TOKEN_KEY = "accessToken"

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null
  }

  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function getAccessToken(): string | null {
  return getSessionStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null
}

export function setAccessToken(token: string | null): void {
  const storage = getSessionStorage()
  if (!storage) {
    return
  }

  if (token === null) {
    storage.removeItem(ACCESS_TOKEN_KEY)
    return
  }

  storage.setItem(ACCESS_TOKEN_KEY, token)
}

export function clearAccessToken(): void {
  setAccessToken(null)
}
