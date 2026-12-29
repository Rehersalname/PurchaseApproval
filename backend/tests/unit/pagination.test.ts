import { HttpError } from "../../src/utils/http-error"
import {
  MAX_EXPORT_ROWS,
  MAX_REPORT_RANGE_DAYS,
  assertExportSize,
  assertReportPeriod,
  decodeCursor,
  encodeCursor,
  parsePageLimit,
} from "../../src/utils/pagination"

describe("pagination helpers", () => {
  it("defaults limit to 50 and rejects values over 100", () => {
    expect(parsePageLimit(undefined)).toBe(50)
    expect(parsePageLimit(1)).toBe(1)
    expect(parsePageLimit(100)).toBe(100)
    expect(() => parsePageLimit(101)).toThrow(HttpError)
    expect(() => parsePageLimit(0)).toThrow(HttpError)
  })

  it("round-trips createdAt and id through the opaque cursor", () => {
    const at = new Date("2026-09-09T09:42:00.000Z")
    const encoded = encodeCursor(at, "req_1")
    expect(decodeCursor(encoded)).toEqual({ at, id: "req_1" })
  })

  it("rejects a malformed cursor", () => {
    expect(() => decodeCursor("not-a-cursor")).toThrow(HttpError)
  })

  it("caps CSV and report rows at 5000", () => {
    expect(() => assertExportSize(MAX_EXPORT_ROWS)).not.toThrow()
    try {
      assertExportSize(MAX_EXPORT_ROWS + 1)
      throw new Error("expected EXPORT_TOO_LARGE")
    } catch (error) {
      expect(error).toMatchObject({ statusCode: 422, code: "EXPORT_TOO_LARGE" })
    }
  })

  it("requires a report period of 366 days or less", () => {
    const from = new Date("2026-01-01T00:00:00.000Z")
    const within = new Date(from.getTime() + MAX_REPORT_RANGE_DAYS * 24 * 60 * 60 * 1000)
    const tooLong = new Date(within.getTime() + 1)
    expect(assertReportPeriod(from.toISOString(), within.toISOString())).toEqual({
      from,
      to: within,
    })
    try {
      assertReportPeriod(from.toISOString(), tooLong.toISOString())
      throw new Error("expected PERIOD_TOO_LONG")
    } catch (error) {
      expect(error).toMatchObject({ statusCode: 422, code: "PERIOD_TOO_LONG" })
    }
  })
})
