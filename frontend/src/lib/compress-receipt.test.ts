import imageCompression from "browser-image-compression"
import { compressReceipt } from "@/lib/compress-receipt"

vi.mock("browser-image-compression", () => ({
  default: vi.fn(),
}))

const mockedCompress = vi.mocked(imageCompression)

function makeFile(size: number) {
  return new File([new Uint8Array(size)], "receipt.jpg", { type: "image/jpeg" })
}

describe("compressReceipt", () => {
  it("returns the compressed file on success", async () => {
    const original = makeFile(100)
    const compressed = makeFile(50)
    mockedCompress.mockResolvedValueOnce(compressed)

    await expect(compressReceipt(original)).resolves.toBe(compressed)
  })

  it("returns the original when compression throws and the file is under 5 MB", async () => {
    const original = makeFile(1024)
    mockedCompress.mockRejectedValueOnce(new Error("fail"))

    await expect(compressReceipt(original)).resolves.toBe(original)
  })

  it("rejects when compression throws and the file is over 5 MB", async () => {
    const original = makeFile(5 * 1024 * 1024 + 1)
    mockedCompress.mockRejectedValueOnce(new Error("fail"))

    await expect(compressReceipt(original)).rejects.toThrow(
      "Receipt photo is too large. Use a photo under 5 MB.",
    )
  })
})
