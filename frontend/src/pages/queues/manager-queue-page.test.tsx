import { QueryStatus } from "@/components/query-status"
import { QueueList } from "@/features/queues/queue-list"
import { useQueue } from "@/features/queues/use-queue"
import { jsonResponse, requestPath } from "@/test/fetch"
import { buyerUser, makeRequest, managerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

function FinanceQueuePage() {
  const query = useQueue("finance")
  return (
    <div>
      <h1>Finance queue</h1>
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
    </div>
  )
}

describe("Finance queue (status filter)", () => {
  it("lets a Finance Manager see pending-finance items", async () => {
    await renderApp(<FinanceQueuePage />, {
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/api/v1/purchase-requests")) {
          return jsonResponse({
            items: [makeRequest({ title: "Office chairs", status: "PENDING_FINANCE" })],
          })
        }
      },
    })
    expect(await screen.findByRole("heading", { name: "Finance queue" })).toBeInTheDocument()
    expect(await screen.findByText("Office chairs")).toBeInTheDocument()
  })

  it("does not treat a Buyer as the concerned actor on those items", async () => {
    await renderApp(null, {
      route: "/requests",
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/purchase-requests")) {
          return jsonResponse({ items: [makeRequest({ title: "Office chairs" })] })
        }
      },
    })
    expect(await screen.findAllByText("Office chairs")).not.toHaveLength(0)
    expect(screen.queryByRole("link", { name: "Take action" })).not.toBeInTheDocument()
  })
})
