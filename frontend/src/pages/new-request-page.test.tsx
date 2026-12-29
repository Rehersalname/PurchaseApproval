import { operationManagerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("NewRequestPage", () => {
  it("shows an Outlet shop list on the Operation Manager step", async () => {
    await renderApp(null, { route: "/requests/new", user: operationManagerUser })
    expect(await screen.findByLabelText("Outlet")).toBeInTheDocument()
    expect(screen.getByRole("option", { name: "Main Shop" })).toBeInTheDocument()
    expect(screen.getByRole("option", { name: "Downtown" })).toBeInTheDocument()
    expect(screen.getByLabelText("Proposal photos")).toBeInTheDocument()
  })
})
