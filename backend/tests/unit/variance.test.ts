import { checkVariance } from "../../src/domain/variance"

describe("checkVariance", () => {
  describe("Within Budget", () => {
    it("returns WITHIN_BUDGET when amount is strictly less than budget", () => {
      expect(
        checkVariance({ budgetAmount: 100, amount: 80 }),
      ).toBe("WITHIN_BUDGET")
    })

    it("returns WITHIN_BUDGET on equality", () => {
      expect(
        checkVariance({ budgetAmount: 100, amount: 100 }),
      ).toBe("WITHIN_BUDGET")
    })

    it("returns WITHIN_BUDGET when both are zero", () => {
      expect(
        checkVariance({ budgetAmount: 0, amount: 0 }),
      ).toBe("WITHIN_BUDGET")
    })

    it("treats two-decimal values as equal after cents rounding", () => {
      expect(
        checkVariance({ budgetAmount: 10.1, amount: 10.1 }),
      ).toBe("WITHIN_BUDGET")
      expect(
        checkVariance({ budgetAmount: 10.1, amount: 10.1 }),
      ).toBe("WITHIN_BUDGET")
    })

    it("rounds 99.995 vs 100.00 to equal cents (half away from zero)", () => {
      expect(Math.round(99.995 * 100)).toBe(10000)
      expect(Math.round(100.0 * 100)).toBe(10000)
      expect(
        checkVariance({ budgetAmount: 100.0, amount: 99.995 }),
      ).toBe("WITHIN_BUDGET")
    })
  })

  describe("Over Budget", () => {
    it("returns OVER_BUDGET when amount is strictly greater", () => {
      expect(
        checkVariance({ budgetAmount: 100, amount: 100.01 }),
      ).toBe("OVER_BUDGET")
    })

    it("returns OVER_BUDGET for a large overage", () => {
      expect(
        checkVariance({ budgetAmount: 100, amount: 500 }),
      ).toBe("OVER_BUDGET")
    })

    it("returns OVER_BUDGET when budget is zero and amount is positive", () => {
      expect(
        checkVariance({ budgetAmount: 0, amount: 1 }),
      ).toBe("OVER_BUDGET")
    })
  })

  describe("invalid money", () => {
    it("throws INVALID_MONEY for NaN", () => {
      expect(() =>
        checkVariance({ budgetAmount: Number.NaN, amount: 1 }),
      ).toThrow("INVALID_MONEY")
      expect(() =>
        checkVariance({ budgetAmount: 1, amount: Number.NaN }),
      ).toThrow("INVALID_MONEY")
    })

    it("throws INVALID_MONEY for Infinity", () => {
      expect(() =>
        checkVariance({ budgetAmount: Number.POSITIVE_INFINITY, amount: 1 }),
      ).toThrow("INVALID_MONEY")
      expect(() =>
        checkVariance({
          budgetAmount: 1,
          amount: Number.NEGATIVE_INFINITY,
        }),
      ).toThrow("INVALID_MONEY")
    })

    it("throws NEGATIVE_MONEY for negative values", () => {
      expect(() =>
        checkVariance({ budgetAmount: -1, amount: 1 }),
      ).toThrow("NEGATIVE_MONEY")
      expect(() =>
        checkVariance({ budgetAmount: 1, amount: -0.01 }),
      ).toThrow("NEGATIVE_MONEY")
    })
  })
})
