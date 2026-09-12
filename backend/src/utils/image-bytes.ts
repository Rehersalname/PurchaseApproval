const JPEG = "image/jpeg"
const PNG = "image/png"
const WEBP = "image/webp"

export type ImageMime = typeof JPEG | typeof PNG | typeof WEBP

export function detectImageMime(buffer: Buffer): ImageMime | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return JPEG
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return PNG
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return WEBP
  }
  return null
}

export function imageMatchesDeclaredMime(file: Express.Multer.File): boolean {
  if (!file.buffer) {
    return false
  }
  const detected = detectImageMime(file.buffer)
  return detected !== null && detected === file.mimetype
}
