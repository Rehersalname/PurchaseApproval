import { formatYangon, yangonMonthStartLocal } from "@/lib/datetime"

describe("formatYangon", () => {
  it("formats a known UTC instant with date and time", () => {
    expect(formatYangon("2026-09-09T09:42:00.000Z")).toBe("9 Sep 2026, 4:12 PM")
  })

  it("uses Asia/Yangon rather than the machine local zone", () => {
    const utcNoon = "2026-09-09T12:00:00.000Z"
    const formatted = formatYangon(utcNoon)
    expect(formatted).toBe("9 Sep 2026, 6:30 PM")
    expect(formatted).not.toContain("(Yangon)")
    expect(formatted).toContain("6:30 PM")
    expect(formatted).not.toBe(
      new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).format(new Date(utcNoon)),
    )
  })
})

describe("yangonMonthStartLocal", () => {
  it("uses the Yangon calendar month, not UTC midnight", () => {
    expect(yangonMonthStartLocal("2026-09-01T00:00:00.000Z")).toBe("2026-09-01T00:00")
    expect(yangonMonthStartLocal("2026-08-31T20:00:00.000Z")).toBe("2026-09-01T00:00")
    expect(yangonMonthStartLocal("2026-08-31T17:00:00.000Z")).toBe("2026-08-01T00:00")
  })
})
