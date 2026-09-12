import { detectImageMime, imageMatchesDeclaredMime } from "../../src/utils/image-bytes"

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const webp = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
])

describe("image-bytes", () => {
  it("detects JPEG, PNG, and WebP magic bytes", () => {
    expect(detectImageMime(jpeg)).toBe("image/jpeg")
    expect(detectImageMime(png)).toBe("image/png")
    expect(detectImageMime(webp)).toBe("image/webp")
    expect(detectImageMime(Buffer.from("hello"))).toBeNull()
  })

  it("rejects non-image bytes declared as an allowed image MIME", () => {
    expect(
      imageMatchesDeclaredMime({
        buffer: Buffer.from("not-an-image"),
        mimetype: "image/jpeg",
      } as Express.Multer.File),
    ).toBe(false)
    expect(
      imageMatchesDeclaredMime({
        buffer: jpeg,
        mimetype: "image/png",
      } as Express.Multer.File),
    ).toBe(false)
    expect(
      imageMatchesDeclaredMime({
        buffer: jpeg,
        mimetype: "image/jpeg",
      } as Express.Multer.File),
    ).toBe(true)
  })
})
