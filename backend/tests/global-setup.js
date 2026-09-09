const { execSync } = require("child_process")
const { config } = require("dotenv")
const path = require("path")

module.exports = function globalSetup() {
  config({ path: path.resolve(__dirname, "../.env.test") })
  process.env.NODE_ENV = "test"
  const npx = process.platform === "win32" ? "npx.cmd" : "npx"
  const shell = process.platform === "win32" ? "cmd.exe" : "/bin/sh"
  execSync(`${npx} prisma generate`, {
    stdio: "inherit",
    env: { ...process.env },
    shell,
  })
  execSync(`${npx} prisma migrate deploy`, {
    stdio: "inherit",
    env: { ...process.env },
    shell,
  })
}
