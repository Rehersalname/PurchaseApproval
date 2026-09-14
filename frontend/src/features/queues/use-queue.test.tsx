import { QueryStatus } from "@/components/query-status"
import { QueueList } from "@/features/queues/queue-list"
import { useQueue } from "@/features/queues/use-queue"
import { jsonResponse, requestPath } from "@/test/fetch"
import { makeRequest, managerUser } from "@/test/fixtures"
import { renderApp, screen, userEvent, waitFor } from "@/test/render"

function QueueProbe() {
  const query = useQueue("manager")
  return (
    <QueryStatus
      isPending={query.isPending}
      isError={query.isError}
      isFetching={query.isFetching && !query.isFetchingNextPage}
      errorMessage={query.error?.message}
      isEmpty={query.items.length === 0}
      onRetry={() => {
        void query.refetch()
      }}
    >
      <QueueList items={query.items} />
    </QueryStatus>
  )
}

describe("useQueue", () => {
  it("shows loading status while pending", async () => {
    await renderApp(<QueueProbe />, {
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/purchase-requests")) {
          return new Promise(() => undefined)
        }
      },
    })
    expect(await screen.findByRole("status")).toHaveTextContent("Loading queue")
  })

  it("renders item titles on success", async () => {
    await renderApp(<QueueProbe />, {
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/api/v1/purchase-requests")) {
          return jsonResponse({ items: [makeRequest({ title: "Office chairs" })] })
        }
      },
    })
    expect(await screen.findByText("Office chairs")).toBeInTheDocument()
  })

  it("shows error UI and Retry refetches", async () => {
    let shouldFail = true
    const user = userEvent.setup()
    await renderApp(<QueueProbe />, {
      user: managerUser,
      fetchHandler: (url) => {
        if (!requestPath(url).includes("/api/v1/purchase-requests")) {
          return
        }
        if (shouldFail) {
          return jsonResponse(
            { error: { code: "SERVER", message: "Queue failed" } },
            500,
          )
        }
        return jsonResponse({ items: [makeRequest()] })
      },
    })
    expect(await screen.findByText("Queue failed")).toBeInTheDocument()
    shouldFail = false
    await user.click(screen.getByRole("button", { name: "Retry" }))
    expect(await screen.findByText("Office chairs")).toBeInTheDocument()
  })

  it("keeps the list visible while refetching", async () => {
    await renderApp(<QueueProbe />, {
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/api/v1/purchase-requests")) {
          return jsonResponse({ items: [makeRequest({ title: "Office chairs" })] })
        }
      },
    })
    expect(await screen.findByText("Office chairs")).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument()
    })
    expect(screen.getByText("Office chairs")).toBeInTheDocument()
  })
})
