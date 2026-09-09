import { randomBytes } from "crypto"
import { createReadStream } from "fs"
import { mkdir, unlink, writeFile } from "fs/promises"
import path from "path"
import type { ReadStream } from "fs"
import { env } from "../config/env"

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
}

export async function saveReceiptFile(file: Express.Multer.File): Promise<string> {
  const ext = EXT_BY_MIME[file.mimetype] ?? ""
  const storedName = `${randomBytes(16).toString("hex")}${ext}`
  const dir = path.resolve(env.UPLOADS_DIR)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, storedName), file.buffer)
  return storedName
}

export function receiptAbsolutePath(storedName: string): string {
  return path.join(path.resolve(env.UPLOADS_DIR), path.basename(storedName))
}

export function openReceiptStream(storedName: string): ReadStream {
  return createReadStream(receiptAbsolutePath(storedName))
}

export async function deleteReceiptFile(storedName: string): Promise<void> {
  try {
    await unlink(receiptAbsolutePath(storedName))
  } catch {
    // ignore missing files
  }
}
