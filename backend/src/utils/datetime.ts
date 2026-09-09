const YANGON = "Asia/Yangon"

export function formatYangon(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: YANGON,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date)

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""

  return `${get("day")} ${get("month")} ${get("year")}, ${get("hour")}:${get("minute")} ${get("dayPeriod")} (Yangon)`
}

export function formatYangonOrEmpty(value: Date | string | null | undefined): string {
  if (!value) {
    return ""
  }
  return formatYangon(value)
}
