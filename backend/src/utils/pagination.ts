import { HttpError } from "./http-error"

export const DEFAULT_PAGE_LIMIT = 50
export const MAX_PAGE_LIMIT = 100
export const MAX_EXPORT_ROWS = 5000
export const MAX_REPORT_RANGE_DAYS = 366

const MAX_REPORT_RANGE_MS = MAX_REPORT_RANGE_DAYS * 24 * 60 * 60 * 1000

export type Cursor = { at: Date; id: string }

export function parsePageLimit(raw?: unknown): number {
  if (raw === undefined || raw === null || raw === "") {
    return DEFAULT_PAGE_LIMIT
  }
  const n = typeof raw === "number" ? raw : Number(raw)
  if (!Number.isInteger(n) || n < 1 || n > MAX_PAGE_LIMIT) {
    throw new HttpError(422, "VALIDATION_ERROR")
  }
  return n
}

export function encodeCursor(at: Date, id: string): string {
  return Buffer.from(`${at.toISOString()}|${id}`, "utf8").toString("base64url")
}

export function decodeCursor(raw?: string): Cursor | undefined {
  if (!raw) {
    return undefined
  }
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8")
    const sep = decoded.indexOf("|")
    if (sep <= 0) {
      throw new Error("bad cursor")
    }
    const at = new Date(decoded.slice(0, sep))
    const id = decoded.slice(sep + 1)
    if (!id || Number.isNaN(at.getTime())) {
      throw new Error("bad cursor")
    }
    return { at, id }
  } catch {
    throw new HttpError(422, "VALIDATION_ERROR")
  }
}

export function parsePageQuery(input: { limit?: unknown; cursor?: unknown }): {
  limit: number
  cursor?: Cursor
} {
  const limit = parsePageLimit(input.limit)
  const cursor =
    input.cursor === undefined || input.cursor === null || input.cursor === ""
      ? undefined
      : decodeCursor(String(input.cursor))
  return { limit, cursor }
}

export function slicePage<T extends { createdAt: Date; id: string }>(
  rows: T[],
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit
  const items = hasMore ? rows.slice(0, limit) : rows
  const last = items[items.length - 1]
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor(last.createdAt, last.id) : null,
  }
}

export function descCursorWhere(cursor?: Cursor) {
  if (!cursor) {
    return {}
  }
  return {
    OR: [
      { createdAt: { lt: cursor.at } },
      { AND: [{ createdAt: cursor.at }, { id: { lt: cursor.id } }] },
    ],
  }
}

export function ascCursorWhere(cursor?: Cursor) {
  if (!cursor) {
    return {}
  }
  return {
    OR: [
      { createdAt: { gt: cursor.at } },
      { AND: [{ createdAt: cursor.at }, { id: { gt: cursor.id } }] },
    ],
  }
}

export function assertExportSize(count: number): void {
  if (count > MAX_EXPORT_ROWS) {
    throw new HttpError(422, "EXPORT_TOO_LARGE")
  }
}

export function assertReportPeriod(from: string, to: string): { from: Date; to: Date } {
  const start = new Date(from)
  const end = new Date(to)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new HttpError(422, "VALIDATION_ERROR")
  }
  if (end < start) {
    throw new HttpError(422, "VALIDATION_ERROR")
  }
  if (end.getTime() - start.getTime() > MAX_REPORT_RANGE_MS) {
    throw new HttpError(422, "PERIOD_TOO_LONG")
  }
  return { from: start, to: end }
}
