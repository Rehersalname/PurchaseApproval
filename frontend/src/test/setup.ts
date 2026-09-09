import "@testing-library/jest-dom/vitest"
import i18n from "@/i18n"

beforeEach(() => {
  void i18n.changeLanguage("en")
  document.documentElement.lang = "en"
})

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.classList.remove("dark", "light")
})

if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  })
}

if (!URL.createObjectURL) {
  URL.createObjectURL = vi.fn(() => "blob:mock")
}
if (!URL.revokeObjectURL) {
  URL.revokeObjectURL = vi.fn()
}
