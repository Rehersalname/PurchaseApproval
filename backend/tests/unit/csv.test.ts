import { toCsv } from "../../src/utils/csv"

describe("toCsv", () => {
  it("prefixes formula-leading text so spreadsheets do not execute it", () => {
    const csv = toCsv(["title"], [["=HYPERLINK(\"http://evil.example\")"], ["+cmd"], ["-2+3"], ["@SUM(1)"]])
    expect(csv).toContain("'=HYPERLINK")
    expect(csv).toContain("'+cmd")
    expect(csv).toContain("'-2+3")
    expect(csv).toContain("'@SUM(1)")
  })

  it("keeps numeric cells and ordinary titles unchanged", () => {
    const csv = toCsv(["title", "amount"], [["Office paper", -50]])
    expect(csv).toContain("Office paper,-50")
    expect(csv).not.toContain("'-50")
  })
})
