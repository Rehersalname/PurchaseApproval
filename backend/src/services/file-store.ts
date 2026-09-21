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
let bucketsReady: Promise<void> | undefined

const STORAGE_TIMEOUT_MS = 15_000

function isNewSupabaseApiKey(key: string): boolean {
  return key.startsWith("sb_publishable_") || key.startsWith("sb_secret_")
}

function withTimeoutSignal(init?: RequestInit): RequestInit {
  return { ...init, signal: AbortSignal.timeout(STORAGE_TIMEOUT_MS) }
}

/**
 * New Supabase secret/publishable keys are not JWTs. supabase-js still may attach
 * them as Authorization: Bearer, which Storage rejects with Invalid JWT.
 * Keep them on the apikey header only.
 */
function supabaseFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers)
  const key = env.SUPABASE_SERVICE_ROLE_KEY
  if (key && isNewSupabaseApiKey(key)) {
    headers.set("apikey", key)
    headers.delete("Authorization")
  }
  return fetch(input, withTimeoutSignal({ ...init, headers }))
}

function storageErrorMessage(cause?: unknown): string {
  if (!cause) {
    return "unknown storage error"
  }
  if (cause instanceof Error && cause.message) {
    return cause.message
  }
  if (typeof cause === "string" && cause) {
    return cause
  }
  if (typeof cause === "object" && cause !== null) {
    const record = cause as { message?: unknown; error?: unknown; statusCode?: unknown }
    if (typeof record.message === "string" && record.message) {
      return record.message
    }
    if (typeof record.error === "string" && record.error) {
      return record.error
    }
  }
  try {
    return JSON.stringify(cause)
  } catch {
    return "unknown storage error"
  }
}

function storageUnavailable(cause?: unknown): HttpError {
  console.error("File storage error:", storageErrorMessage(cause))
  return new HttpError(503, "STORAGE_UNAVAILABLE")
}

function isMissingBucketError(cause: unknown): boolean {
  const message = storageErrorMessage(cause).toLowerCase()
  return message.includes("bucket") && (message.includes("not found") || message.includes("does not exist"))
}

function supabase(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw storageUnavailable("Supabase storage is not configured")
  }
  if (!supabaseClient) {
    supabaseClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: supabaseFetch,
      },
    })
  }
  return supabaseClient
}

async function ensureBucket(name: string): Promise<void> {
  const client = supabase()
  const { data: buckets, error: listError } = await client.storage.listBuckets()
  if (listError) {
    throw storageUnavailable(listError)
  }
  if (buckets?.some((item) => item.name === name)) {
    return
  }
  const { error: createError } = await client.storage.createBucket(name, {
    public: false,
    fileSizeLimit: 5 * 1024 * 1024,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  })
  if (createError) {
    const message = storageErrorMessage(createError).toLowerCase()
    // Race: another instance created the bucket first.
    if (message.includes("already exists") || message.includes("duplicate")) {
      return
    }
    throw storageUnavailable(createError)
  }
}

export async function ensureStorageReady(): Promise<void> {
  if (env.FILE_STORAGE !== "supabase") {
    return
  }
  if (!bucketsReady) {
    bucketsReady = (async () => {
      await ensureBucket(env.SUPABASE_RECEIPTS_BUCKET)
      await ensureBucket(env.SUPABASE_AVATARS_BUCKET)
      console.log(
        `Supabase storage ready (buckets: ${env.SUPABASE_RECEIPTS_BUCKET}, ${env.SUPABASE_AVATARS_BUCKET})`,
      )
    })().catch((error) => {
      bucketsReady = undefined
      throw error
    })
  }
  await bucketsReady
}

async function uploadToSupabase(
  kind: FileKind,
  storedName: string,
  file: Express.Multer.File,
): Promise<void> {
  await ensureStorageReady()
  const { error } = await supabase().storage.from(bucket(kind)).upload(storedName, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  })
  if (!error) {
    return
  }
  if (isMissingBucketError(error)) {
    bucketsReady = undefined
    await ensureStorageReady()
    const retry = await supabase().storage.from(bucket(kind)).upload(storedName, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    })
    if (!retry.error) {
      return
    }
    throw storageUnavailable(retry.error)
  }
  throw storageUnavailable(error)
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
      await uploadToSupabase(kind, storedName, file)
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
