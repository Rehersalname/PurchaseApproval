import imageCompression from "browser-image-compression"
import { compressAvatar } from "@/lib/compress-avatar"

vi.mock("browser-image-compression", () => ({
  default: vi.fn(),
}))

const mockedCompress = vi.mocked(imageCompression)

function makeFile(size: number) {
  return new File([new Uint8Array(size)], "avatar.jpg", { type: "image/jpeg" })
}

describe("compressAvatar", () => {
  it("returns the compressed file on success", async () => {
    const original = makeFile(100)
    const compressed = makeFile(50)
    mockedCompress.mockResolvedValueOnce(compressed)

    await expect(compressAvatar(original)).resolves.toBe(compressed)
    expect(mockedCompress).toHaveBeenCalledWith(
      original,
      expect.objectContaining({
        maxSizeMB: 1,
        maxWidthOrHeight: 512,
        useWebWorker: true,
        fileType: "image/jpeg",
      }),
    )
  })

  it("returns the original when compression throws and the file is under 5 MB", async () => {
    const original = makeFile(1024)
    mockedCompress.mockRejectedValueOnce(new Error("fail"))

    await expect(compressAvatar(original)).resolves.toBe(original)
  })

  it("rejects when compression throws and the file is over 5 MB", async () => {
    const original = makeFile(5 * 1024 * 1024 + 1)
    mockedCompress.mockRejectedValueOnce(new Error("fail"))

    await expect(compressAvatar(original)).rejects.toThrow(
      "Profile picture is too large. Use a photo under 5 MB.",
    )
  })
})
