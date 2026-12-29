const TZ = "Asia/Yangon"
const YANGON_OFFSET_MS = 6.5 * 60 * 60 * 1000

function part(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): string {
  return parts.find((item) => item.type === type)?.value ?? ""
}

export function formatYangon(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(iso))

  const monthRaw = part(parts, "month")
  const month = monthRaw === "Sept" ? "Sep" : monthRaw
  const dayPeriod = part(parts, "dayPeriod").replaceAll(".", "").toUpperCase()

  return `${part(parts, "day")} ${month} ${part(parts, "year")}, ${part(parts, "hour")}:${part(parts, "minute")} ${dayPeriod}`
}

export function yangonLocalToIso(local: string): string {
  const [datePart, timePart = "00:00"] = local.split("T")
  const [year, month, day] = datePart.split("-").map(Number)
  const [hour, minute] = timePart.split(":").map(Number)
  const utcMs = Date.UTC(year, month - 1, day, hour, minute) - YANGON_OFFSET_MS
  return new Date(utcMs).toISOString()
}

export function yangonLocalToIsoEndOfMinute(local: string): string {
  return new Date(new Date(yangonLocalToIso(local)).getTime() + 60_000 - 1).toISOString()
}

export function yangonMonthStartLocal(iso: string): string {
  const local = isoToYangonLocalInput(iso)
  const [datePart] = local.split("T")
  const [year, month] = datePart.split("-")
  return `${year}-${month}-01T00:00`
}

export function isoToYangonLocalInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso))

  return `${part(parts, "year")}-${part(parts, "month")}-${part(parts, "day")}T${part(parts, "hour")}:${part(parts, "minute")}`
}
