import { compressImageFile } from "@/lib/compress-image"

export async function compressAvatar(file: File): Promise<File> {
  return compressImageFile(
    file,
    { maxSizeMB: 1, maxWidthOrHeight: 512 },
    "Profile picture is too large. Use a photo under 5 MB.",
  )
}
