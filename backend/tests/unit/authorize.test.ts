import type { Request, Response } from "express"
import { authorize } from "../../src/middleware/authorize"
import { HttpError } from "../../src/utils/http-error"

function mockRes() {
  return {} as Response
}

describe("authorize", () => {
  it("returns 401 when role is missing", () => {
    const req = { userId: "u1" } as Request
    const next = jest.fn()
    authorize("FINANCE_MANAGER")(req, mockRes(), next)
    expect(next).toHaveBeenCalledTimes(1)
    const error = next.mock.calls[0][0] as HttpError
    expect(error).toBeInstanceOf(HttpError)
    expect(error.statusCode).toBe(401)
    expect(error.code).toBe("UNAUTHORIZED")
  })

  it("returns 403 when the role is not allowed", () => {
    const req = { userId: "u1", role: "OPERATION_MANAGER" } as Request
    const next = jest.fn()
    authorize("FINANCE_MANAGER")(req, mockRes(), next)
    const error = next.mock.calls[0][0] as HttpError
    expect(error.statusCode).toBe(403)
    expect(error.code).toBe("FORBIDDEN")
  })

  it("calls next() when the role is allowed", () => {
    const req = { userId: "u1", role: "FINANCE_MANAGER" } as Request
    const next = jest.fn()
    authorize("FINANCE_MANAGER")(req, mockRes(), next)
    expect(next).toHaveBeenCalledWith()
  })
})
