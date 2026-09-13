const MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
}

export function receiptTitleSlug(title: string): string {
  return title
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 40)
}

export function receiptDownloadName(input: {
  title: string
  purchaseRequestId: string
  sortOrder: number
  mimeType: string
}): string {
  const nnn = String(input.sortOrder).padStart(3, "0")
  const slug = receiptTitleSlug(input.title)
  if (!slug) {
    return `receipt_${input.purchaseRequestId}_${nnn}.jpg`
  }
  const ext = MIME_EXT[input.mimeType] ?? ".jpg"
  return `${slug}_${nnn}${ext}`
}
