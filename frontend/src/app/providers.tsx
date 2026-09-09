import { QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import type { QueryClient } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { ThemeProvider } from "@/components/theme-provider"
import { AuthProvider } from "@/features/auth/auth-provider"
import { queryClient as defaultQueryClient } from "@/lib/query-client"

type AppProvidersProps = {
  children: ReactNode
  queryClient?: QueryClient
}

export function AppProviders({
  children,
  queryClient = defaultQueryClient,
}: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="system" storageKey="vite-ui-theme">
        <AuthProvider>
          {children}
          {import.meta.env.DEV && import.meta.env.MODE !== "test" ? (
            <ReactQueryDevtools initialIsOpen={false} />
          ) : null}
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
