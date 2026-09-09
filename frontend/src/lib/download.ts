import { api } from "@/lib/api-client"

export async function downloadCsv(path: string, filename: string): Promise<void> {
  const blob = await api.getBlob(path)
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
