import { compressImageFile } from "@/lib/compress-image"

export async function compressReceipt(file: File): Promise<File> {
  return compressImageFile(
    file,
    { maxSizeMB: 1, maxWidthOrHeight: 1920 },
    "Receipt photo is too large. Use a photo under 5 MB.",
  )
}
