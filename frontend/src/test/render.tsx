import { QueryClient } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { createMemoryRouter } from "react-router"
import { RouterProvider } from "react-router/dom"
import { AppProviders } from "@/app/providers"
import { routeConfig } from "@/app/router"
import { AppLayout } from "@/components/layout/app-layout"
import { setAccessToken } from "@/lib/auth-storage"
import { installFetchMock } from "@/test/fetch"
import type { User } from "@/types/api"

type FetchHandler = (
  url: string,
  init?: RequestInit,
) => Response | Promise<Response | void> | void

type RenderOptions = {
  route?: string
  user?: User
  fetchHandler?: FetchHandler
  isolated?: boolean
}

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
      },
      mutations: { retry: false },
    },
  })
}

export async function renderApp(ui?: ReactNode, options: RenderOptions = {}) {
  const isolated = options.isolated ?? Boolean(ui)
  const { route = ui ? "/__test" : "/", user } = options

  if (user) {
    setAccessToken("test-token")
  }

  installFetchMock({ user, handler: options.fetchHandler })

  const routes = ui
    ? [
        isolated
          ? { path: "/__test", element: ui }
          : {
              path: "/__test",
              element: <AppLayout />,
              children: [{ index: true, element: ui }],
            },
        ...routeConfig,
      ]
    : routeConfig

  const router = createMemoryRouter(routes, { initialEntries: [route] })
  const view = render(
    <AppProviders queryClient={createTestQueryClient()}>
      <RouterProvider router={router} />
    </AppProviders>,
  )

  if (user && !isolated) {
    await screen.findByRole("button", { name: "Logout" })
  }

  return view
}

export { screen, waitFor, within } from "@testing-library/react"
export { default as userEvent } from "@testing-library/user-event"
