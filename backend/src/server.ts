import { env } from "./config/env"
import { createApp } from "./app"

async function main() {
  const app = createApp()
  app.listen(env.PORT, "0.0.0.0", () => {
    console.log(`Purchase Approval API listening on port ${env.PORT}`)
  })
}

void main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
