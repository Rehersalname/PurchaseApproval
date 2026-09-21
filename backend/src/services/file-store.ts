import { randomBytes } from "crypto"
import { createReadStream } from "fs"
import { mkdir, unlink, writeFile } from "fs/promises"
import path from "path"
import { Readable } from "stream"
import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { env } from "../config/env"
import { HttpError } from "../utils/http-error"

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
}

export type FileKind = "receipt" | "proposal" | "avatar"

function newStoredName(file: Express.Multer.File): string {
  const ext = EXT_BY_MIME[file.mimetype] ?? ""
  return `${randomBytes(16).toString("hex")}${ext}`
}

function localDir(kind: FileKind): string {
  return path.resolve(kind === "avatar" ? env.AVATARS_DIR : env.UPLOADS_DIR)
}

function localPath(kind: FileKind, storedName: string): string {
  return path.join(localDir(kind), path.basename(storedName))
}

function bucket(kind: FileKind): string {
  return kind === "avatar" ? env.SUPABASE_AVATARS_BUCKET : env.SUPABASE_RECEIPTS_BUCKET
}

let supabaseClient: SupabaseClient | undefined

const STORAGE_TIMEOUT_MS = 15_000

function withTimeoutSignal(init?: RequestInit): RequestInit {
  return { ...init, signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS) }
}

function storageUnavailable(cause?: unknown): HttpError {
  if (cause instanceof Error && cause.message) {
    console.error("File storage error:", cause.message)
  } else if (cause) {
    console.error("File storage error:", cause)
  }
  return new HttpError(503, "STORAGE_UNAVAILABLE")
}

function supabase(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw storageUnavailable("Supabase storage is not configured")
  }
  if (!supabaseClient) {
    supabaseClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => fetch(input, withTimeoutSignal(init)),
      },
    })
  }
  return supabaseClient
}

export async function saveStoredFile(
  kind: FileKind,
  file: Express.Multer.File,
): Promise<string> {
  if (!file.buffer || file.buffer.length === 0) {
    throw new HttpError(422, "VALIDATION_ERROR")
  }
  const storedName = newStoredName(file)
  if (env.FILE_STORAGE === "supabase") {
    try {
      const { error } = await supabase().storage.from(bucket(kind)).upload(storedName, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      })
      if (error) {
        throw storageUnavailable(error)
      }
    } catch (error) {
      if (error instanceof HttpError) {
        throw error
      }
      throw storageUnavailable(error)
    }
    return storedName
  }
  try {
    const dir = localDir(kind)
    await mkdir(dir, { recursive: true })
    await writeFile(localPath(kind, storedName), file.buffer)
  } catch (error) {
    throw storageUnavailable(error)
  }
  return storedName
}

export async function deleteStoredFile(kind: FileKind, storedName: string): Promise<void> {
  const name = path.basename(storedName)
  if (env.FILE_STORAGE === "supabase") {
    try {
      const { error } = await supabase().storage.from(bucket(kind)).remove([name])
      if (error) {
        throw storageUnavailable(error)
      }
    } catch (error) {
      if (error instanceof HttpError) {
        throw error
      }
      throw storageUnavailable(error)
    }
    return
  }
  try {
    await unlink(localPath(kind, name))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return
    }
    throw storageUnavailable(error)
  }
}

export async function openStoredFileStream(
  kind: FileKind,
  storedName: string,
): Promise<Readable> {
  const name = path.basename(storedName)
  if (env.FILE_STORAGE === "supabase") {
    const { data, error } = await supabase().storage.from(bucket(kind)).download(name)
    if (error || !data) {
      throw new HttpError(404, "NOT_FOUND")
    }
    if (typeof data.stream === "function") {
      return Readable.fromWeb(
        data.stream() as import("node:stream/web").ReadableStream<Uint8Array>,
      )
    }
    return Readable.from(Buffer.from(await data.arrayBuffer()))
  }
  return createReadStream(localPath(kind, name))
}
