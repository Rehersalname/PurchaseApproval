import { inlineContentDisposition } from "../../src/utils/content-disposition"

describe("inlineContentDisposition", () => {
  it("quotes a plain ASCII name", () => {
    expect(inlineContentDisposition("avatar.jpg")).toBe('inline; filename="avatar.jpg"')
  })

  it("strips quotes, backslashes, and control characters so the header stays valid", () => {
    expect(inlineContentDisposition('photo"\r\nname\\x.jpg')).toBe(
      'inline; filename="photo_name_x.jpg"',
    )
  })

  it("falls back when nothing printable remains", () => {
    expect(inlineContentDisposition("ကြေး")).toBe('inline; filename="file"')
  })
})
