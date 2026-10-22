import { formatRequestNumber, yangonDateKey } from "../../src/utils/request-number"

describe("request number", () => {
  it("uses the Myanmar calendar day, including the midnight boundary", () => {
    expect(yangonDateKey(new Date("2026-10-21T17:29:00.000Z"))).toBe("261021")
    expect(yangonDateKey(new Date("2026-10-21T17:30:00.000Z"))).toBe("261022")
  })

  it("formats N-YYMMDD-0001 and keeps extra digits past 9999", () => {
    expect(formatRequestNumber("261022", 1)).toBe("N-261022-0001")
    expect(formatRequestNumber("261022", 42)).toBe("N-261022-0042")
    expect(formatRequestNumber("261022", 10000)).toBe("N-261022-10000")
  })
})
