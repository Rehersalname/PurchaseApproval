import { HttpError } from "../../src/utils/http-error"

describe("HttpError", () => {
  it("stores statusCode, code, and optional details", () => {
    const error = new HttpError(422, "VALIDATION_ERROR", [{ path: "email" }])
    expect(error.statusCode).toBe(422)
    expect(error.code).toBe("VALIDATION_ERROR")
    expect(error.details).toEqual([{ path: "email" }])
  })
})
