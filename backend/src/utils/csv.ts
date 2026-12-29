export function toCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const lines = [headers, ...rows].map((cols) =>
    cols.map(escapeCsvField).join(","),
  )
  return `\uFEFF${lines.join("\r\n")}`
}

function escapeCsvField(value: string | number): string {
  const text = typeof value === "number" ? String(value) : neutralizeFormula(value)
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function neutralizeFormula(value: string): string {
  const normalized = value.replace(/^[\s\u0000-\u001f]+/, "")
  if (/^[=+\-@]/.test(normalized)) {
    return `'${value}`
  }
  return value
}
