import imageCompression from "browser-image-compression"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export async function compressImageFile(
  file: File,
  options: { maxSizeMB: number; maxWidthOrHeight: number },
  tooLargeMessage: string,
): Promise<File> {
  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: options.maxSizeMB,
      maxWidthOrHeight: options.maxWidthOrHeight,
      useWebWorker: true,
      fileType: "image/jpeg",
    })
    if (compressed.type === "image/jpeg") {
      return compressed
    }
    return new File([compressed], compressed.name || file.name, {
      type: "image/jpeg",
      lastModified: compressed.lastModified,
    })
  } catch {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error(tooLargeMessage)
    }
    return file
  }
}
