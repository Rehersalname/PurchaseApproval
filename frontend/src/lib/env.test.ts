import { describe, expect, it } from "vitest"
import { getApiBaseUrl } from "./env"

describe("getApiBaseUrl", () => {
  it("defaults to the local API when no production origin is set", () => {
    expect(getApiBaseUrl()).toBe("http://localhost:3000")
  })
})
