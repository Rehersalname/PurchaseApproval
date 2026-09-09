import { QueryStatus } from "@/components/query-status"
import { QueueList } from "@/features/queues/queue-list"
import { useQueue } from "@/features/queues/use-queue"
import { jsonResponse, requestPath } from "@/test/fetch"
import { buyerUser, makeRequest, managerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

function ManagerQueuePage() {
  const query = useQueue("manager")
  return (
    <div>
      <h1>Manager queue</h1>
      <QueryStatus
        isPending={query.isPending}
        isError={query.isError}
        isFetching={query.isFetching}
        errorMessage={query.error?.message}
        isEmpty={(query.data?.items.length ?? 0) === 0}
        onRetry={() => {
          void query.refetch()
        }}
      >
        <QueueList items={query.data?.items ?? []} />
      </QueryStatus>
    </div>
  )
}

describe("Manager queue (status filter)", () => {
  it("lets a Finance Manager see pending-manager items", async () => {
    await renderApp(<ManagerQueuePage />, {
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/api/v1/purchase-requests")) {
          return jsonResponse({ items: [makeRequest({ title: "Office chairs" })] })
        }
      },
    })
    expect(await screen.findByRole("heading", { name: "Manager queue" })).toBeInTheDocument()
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
