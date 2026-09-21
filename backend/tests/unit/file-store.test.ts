import { ensureStorageReady, saveStoredFile } from "../../src/services/file-store"

jest.mock("../../src/config/env", () => ({
  env: {
    FILE_STORAGE: "local",
    UPLOADS_DIR: require("os").tmpdir() + "/pa-uploads-test",
    AVATARS_DIR: require("os").tmpdir() + "/pa-avatars-test",
    SUPABASE_URL: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    SUPABASE_RECEIPTS_BUCKET: "receipts",
    SUPABASE_AVATARS_BUCKET: "avatars",
  },
}))

describe("file-store local", () => {
  it("ensureStorageReady is a no-op for local storage", async () => {
    await expect(ensureStorageReady()).resolves.toBeUndefined()
  })

  it("saves a jpeg buffer under uploads", async () => {
    const stored = await saveStoredFile("proposal", {
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
      mimetype: "image/jpeg",
      size: 4,
      originalname: "x.jpg",
      fieldname: "photo",
      encoding: "7bit",
      destination: "",
      filename: "",
      path: "",
      stream: null as unknown as NodeJS.ReadableStream,
    } as Express.Multer.File)
    expect(stored).toMatch(/\.jpg$/)
  })
})
