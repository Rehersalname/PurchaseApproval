import { env } from "./config/env"
import { createApp } from "./app"
import { ensureStorageReady } from "./services/file-store"

async function main() {
  try {
    await ensureStorageReady()
  } catch (error) {
    console.error("Supabase storage bootstrap failed; photo uploads will retry on demand", error)
  }
  const app = createApp()
  app.listen(env.PORT, "0.0.0.0", () => {
    console.log(`Purchase Approval API listening on port ${env.PORT}`)
  })
}

void main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
