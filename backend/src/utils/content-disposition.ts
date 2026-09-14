export function inlineContentDisposition(filename: string): string {
  const ascii = filename
    .replace(/["\\\r\n]/g, "_")
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 80)
  const safe = /[A-Za-z0-9]/.test(ascii) ? ascii : "file"
  return `inline; filename="${safe}"`
}
