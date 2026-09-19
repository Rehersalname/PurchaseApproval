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
  return fileDownloadName({ ...input, prefix: "receipt" })
}

export function proposalDownloadName(input: {
  title: string
  purchaseRequestId: string
  sortOrder: number
  mimeType: string
}): string {
  return fileDownloadName({ ...input, prefix: "proposal" })
}

function fileDownloadName(input: {
  title: string
  purchaseRequestId: string
  sortOrder: number
  mimeType: string
  prefix: "receipt" | "proposal"
}): string {
  const nnn = String(input.sortOrder).padStart(3, "0")
  const slug = receiptTitleSlug(input.title)
  if (!slug) {
    return `${input.prefix}_${input.purchaseRequestId}_${nnn}.jpg`
  }
  const ext = MIME_EXT[input.mimeType] ?? ".jpg"
  if (input.prefix === "proposal") {
    return `${slug}_proposal_${nnn}${ext}`
  }
  return `${slug}_${nnn}${ext}`
}
