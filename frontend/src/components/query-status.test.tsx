import { QueryStatus } from "@/components/query-status"
import { renderApp, screen, userEvent } from "@/test/render"

describe("QueryStatus", () => {
  it("shows a loading status when pending", async () => {
    await renderApp(
      <QueryStatus
        isPending
        isError={false}
        isFetching={false}
        isEmpty={false}
        onRetry={() => undefined}
      >
        <p>Items</p>
      </QueryStatus>,
    )
    expect(screen.getByRole("status")).toHaveTextContent("Loading queue")
  })

  it("shows the error and Retry fires onRetry", async () => {
    const onRetry = vi.fn()
    const user = userEvent.setup()
    await renderApp(
      <QueryStatus
        isPending={false}
        isError
        isFetching={false}
        errorMessage="Boom"
        isEmpty={false}
        onRetry={onRetry}
      >
        <p>Items</p>
      </QueryStatus>,
    )
    expect(screen.getByText("Boom")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Retry" }))
    expect(onRetry).toHaveBeenCalled()
  })

  it("shows empty copy on empty success", async () => {
    await renderApp(
      <QueryStatus
        isPending={false}
        isError={false}
        isFetching={false}
        isEmpty
        onRetry={() => undefined}
      >
        <p>Items</p>
      </QueryStatus>,
    )
    expect(screen.getByText("No items in this queue.")).toBeInTheDocument()
    expect(screen.queryByText("Items")).not.toBeInTheDocument()
  })

  it("renders children on success with items", async () => {
    await renderApp(
      <QueryStatus
        isPending={false}
        isError={false}
        isFetching={false}
        isEmpty={false}
        onRetry={() => undefined}
      >
        <p>Office chairs</p>
      </QueryStatus>,
    )
    expect(screen.getByText("Office chairs")).toBeInTheDocument()
  })
})
