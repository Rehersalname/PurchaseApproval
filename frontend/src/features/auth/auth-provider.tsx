import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import type { ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "@/features/queues/query-keys"
import { api, ApiError } from "@/lib/api-client"
import { clearAccessToken, getAccessToken, setAccessToken } from "@/lib/auth-storage"
import type { AuthResponse, LoginRequest, MeResponse, RegisterRequest, User } from "@/types/api"

type AuthContextValue = {
  user: User | null
  isAuthenticated: boolean
  isReady: boolean
  login: (body: LoginRequest) => Promise<void>
  register: (body: RegisterRequest) => Promise<void>
  logout: () => void
  setUser: (user: User) => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUserState] = useState<User | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function boot() {
      const token = getAccessToken()
      if (!token) {
        if (!cancelled) {
          setUserState(null)
          setIsReady(true)
        }
        return
      }

      try {
        const data = await queryClient.fetchQuery({
          queryKey: queryKeys.auth.me,
          queryFn: () => api.get<MeResponse>("/api/v1/auth/me"),
        })
        if (!cancelled) {
          setUserState(data.user)
        }
      } catch {
        clearAccessToken()
        if (!cancelled) {
          setUserState(null)
        }
      } finally {
        if (!cancelled) {
          setIsReady(true)
        }
      }
    }

    void boot()
    return () => {
      cancelled = true
    }
  }, [queryClient])

  const login = useCallback(
    async (body: LoginRequest) => {
      const data = await api.post<AuthResponse, LoginRequest>(
        "/api/v1/auth/login",
        body,
      )
      setAccessToken(data.accessToken)
      setUserState(data.user)
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me })
    },
    [queryClient],
  )

  const register = useCallback(
    async (body: RegisterRequest) => {
      const data = await api.post<AuthResponse, RegisterRequest>(
        "/api/v1/auth/register",
        body,
      )
      setAccessToken(data.accessToken)
      setUserState(data.user)
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me })
    },
    [queryClient],
  )

  const logout = useCallback(() => {
    clearAccessToken()
    queryClient.removeQueries({ queryKey: queryKeys.auth.all })
    setUserState(null)
  }, [queryClient])

  const setUser = useCallback(
    (next: User) => {
      setUserState(next)
      queryClient.setQueryData<MeResponse>(queryKeys.auth.me, { user: next })
    },
    [queryClient],
  )

  const refreshUser = useCallback(async () => {
    const data = await queryClient.fetchQuery({
      queryKey: queryKeys.auth.me,
      queryFn: () => api.get<MeResponse>("/api/v1/auth/me"),
    })
    setUserState(data.user)
  }, [queryClient])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: user !== null,
      isReady,
      login,
      register,
      logout,
      setUser,
      refreshUser,
    }),
    [isReady, login, logout, refreshUser, register, setUser, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

export function getAuthErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.code === "ACCOUNT_DISABLED") {
      return error.message
    }
    return error.message || fallback
  }
  return fallback
}
