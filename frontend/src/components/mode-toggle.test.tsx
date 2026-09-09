import { ModeToggle } from "@/components/mode-toggle"
import { renderApp, screen, userEvent } from "@/test/render"

describe("ModeToggle", () => {
  it("choosing Dark adds dark to the document element", async () => {
    const user = userEvent.setup()
    await renderApp(<ModeToggle />)
    await user.click(screen.getByRole("button", { name: "Toggle theme" }))
    await user.click(await screen.findByRole("menuitem", { name: "Dark" }))
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    expect(localStorage.getItem("vite-ui-theme")).toBe("dark")
  })

  it("choosing Light adds light and removes dark", async () => {
    const user = userEvent.setup()
    document.documentElement.classList.add("dark")
    await renderApp(<ModeToggle />)
    await user.click(screen.getByRole("button", { name: "Toggle theme" }))
    await user.click(await screen.findByRole("menuitem", { name: "Light" }))
    expect(document.documentElement.classList.contains("dark")).toBe(false)
    expect(document.documentElement.classList.contains("light")).toBe(true)
    expect(localStorage.getItem("vite-ui-theme")).toBe("light")
  })
})
