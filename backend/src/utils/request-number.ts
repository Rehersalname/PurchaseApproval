const YANGON = "Asia/Yangon"

export function yangonDateKey(value: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: YANGON,
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${get("year")}${get("month")}${get("day")}`
}

export function formatRequestNumber(dateKey: string, sequence: number): string {
  return `N-${dateKey}-${String(sequence).padStart(4, "0")}`
}
