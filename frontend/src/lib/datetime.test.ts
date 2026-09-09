import { formatYangon } from "@/lib/datetime"

describe("formatYangon", () => {
  it("formats a known UTC instant with date, time, and Yangon label", () => {
    expect(formatYangon("2026-09-09T09:42:00.000Z")).toBe(
      "9 Sep 2026, 4:12 PM (Yangon)",
    )
  })

  it("uses Asia/Yangon rather than the machine local zone", () => {
    const utcNoon = "2026-09-09T12:00:00.000Z"
    const formatted = formatYangon(utcNoon)
    expect(formatted).toContain("(Yangon)")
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
