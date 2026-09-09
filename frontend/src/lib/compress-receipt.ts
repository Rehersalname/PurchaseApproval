import imageCompression from "browser-image-compression"

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export async function compressReceipt(file: File): Promise<File> {
  try {
    return await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: "image/jpeg",
    })
  } catch {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("Receipt photo is too large. Use a photo under 5 MB.")
    }
    return file
  }
}
