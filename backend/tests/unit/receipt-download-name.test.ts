import { proposalDownloadName, receiptDownloadName, receiptTitleSlug } from "../../src/utils/receipt-download-name"

describe("receiptDownloadName", () => {
  it("slugs the title and appends sortOrder plus MIME extension", () => {
    expect(
      receiptDownloadName({
        title: "Local smoke Paper",
        purchaseRequestId: "req-1",
        sortOrder: 1,
        mimeType: "image/jpeg",
      }),
    ).toBe("Local_smoke_Paper_001.jpg")
    expect(
      receiptDownloadName({
        title: "Office chairs",
        purchaseRequestId: "req-1",
        sortOrder: 2,
        mimeType: "image/png",
      }),
    ).toBe("Office_chairs_002.png")
  })

  it("falls back when the title has no Latin letters", () => {
    expect(receiptTitleSlug("ကြေးစာ")).toBe("")
    expect(
      receiptDownloadName({
        title: "ကြေးစာ",
        purchaseRequestId: "abc123",
        sortOrder: 1,
        mimeType: "image/png",
      }),
    ).toBe("receipt_abc123_001.jpg")
  })

  it("keeps at most 40 slug characters", () => {
    const title = "A very long purchase title that should be cut"
    expect(receiptTitleSlug(title).length).toBeLessThanOrEqual(40)
    expect(
      receiptDownloadName({
        title,
        purchaseRequestId: "req-1",
        sortOrder: 5,
        mimeType: "image/webp",
      }),
    ).toBe(`${receiptTitleSlug(title)}_005.webp`)
  })
})

describe("proposalDownloadName", () => {
  it("keeps proposal files distinct from receipt download names", () => {
    expect(
      proposalDownloadName({
        title: "Office chairs",
        purchaseRequestId: "req-1",
        sortOrder: 1,
        mimeType: "image/jpeg",
      }),
    ).toBe("Office_chairs_proposal_001.jpg")
    expect(
      proposalDownloadName({
        title: "ကြေးစာ",
        purchaseRequestId: "abc123",
        sortOrder: 2,
        mimeType: "image/png",
      }),
    ).toBe("proposal_abc123_002.jpg")
  })
})
