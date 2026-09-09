import type { User } from "@/types/api"

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input
  }
  if (input instanceof URL) {
    return input.href
  }
  return input.url
}

export function requestPath(input: RequestInfo | URL): string {
  return new URL(requestUrl(input), "http://localhost:3000").pathname
}

export function emptyFinanceSummary() {
  return {
    cashBalance: 0,
    cashEquivalentsBalance: 0,
    combinedLiquidity: 0,
  }
}

export function emptyFinanceAccounts() {
  return {
    items: [
      {
        id: "cash-1",
        name: "Cash",
        kind: "CASH" as const,
        isDefaultCash: true,
        openingBalance: 0,
      },
      {
        id: "eq-1",
        name: "Cash Equivalents",
        kind: "CASH_EQUIVALENT" as const,
        isDefaultCash: false,
        openingBalance: 0,
      },
    ],
  }
}

export function emptyFinanceReport() {
  return {
    items: [],
    totals: {
      count: 0,
      totalActual: 0,
      totalBudget: 0,
      overBudgetCount: 0,
    },
  }
}

type FetchHandler = (
  url: string,
  init?: RequestInit,
) => Response | Promise<Response | void> | void

export function installFetchMock(options: {
  user?: User
  handler?: FetchHandler
} = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = requestUrl(input)
    const path = requestPath(input)
    const custom = await options.handler?.(url, init)
    if (custom) {
      return custom
    }

    if (path.endsWith("/api/v1/auth/me") && options.user) {
      return jsonResponse({ user: options.user })
    }
    if (path.endsWith("/api/v1/notifications")) {
      return jsonResponse({ items: [] })
    }
    if (path.includes("/purchase-requests/export")) {
      return new Response("id,title\n", {
        status: 200,
        headers: { "Content-Type": "text/csv" },
      })
    }
    if (path.endsWith("/api/v1/purchase-requests")) {
      return jsonResponse({ items: [] })
    }
    if (path.endsWith("/api/v1/finance/summary")) {
      return jsonResponse(emptyFinanceSummary())
    }
    if (path.endsWith("/api/v1/finance/accounts")) {
      return jsonResponse(emptyFinanceAccounts())
    }
    if (path.includes("/api/v1/finance/reports/export")) {
      return new Response("id,title\n", {
        status: 200,
        headers: { "Content-Type": "text/csv" },
      })
    }
    if (path.includes("/api/v1/finance/reports")) {
      return jsonResponse(emptyFinanceReport())
    }
    if (path.endsWith("/api/v1/users")) {
      return jsonResponse({ items: [] })
    }

    return jsonResponse(
      { error: { code: "NOT_FOUND", message: "Not found" } },
      404,
    )
  })

  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}
