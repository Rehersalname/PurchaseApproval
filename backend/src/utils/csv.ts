export function toCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const lines = [headers, ...rows].map((cols) =>
    cols.map(escapeCsvField).join(","),
  )
  return `\uFEFF${lines.join("\r\n")}`
}

function escapeCsvField(value: string | number): string {
  const text = String(value)
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}
