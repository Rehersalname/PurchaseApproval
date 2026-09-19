import { HttpError } from "../../src/utils/http-error"

jest.mock("../../src/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}))

jest.mock("../../src/utils/password", () => ({
  hashPassword: jest.fn(async () => "hashed"),
  verifyPassword: jest.fn(async (password: string, hash: string) => {
    return password === "Password123!" && hash === "hashed"
  }),
}))

jest.mock("../../src/utils/jwt", () => ({
  signAccessToken: jest.fn(() => "token"),
}))

import { prisma } from "../../src/db/prisma"
import * as authService from "../../src/services/auth.service"

const userDelegate = prisma.user as unknown as {
  findUnique: jest.Mock
  create: jest.Mock
}

describe("auth.service", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("login throws 401 INVALID_CREDENTIALS for a bad password", async () => {
    userDelegate.findUnique.mockResolvedValue({
      id: "u1",
      email: "ada@example.com",
      passwordHash: "hashed",
      isActive: true,
      role: "OPERATION_MANAGER",
      name: "Ada",
    })
    await expect(
      authService.login({ email: "ada@example.com", password: "nope" }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    })
  })

  it("assertActiveUser throws 401 ACCOUNT_DISABLED when the user is inactive", async () => {
    userDelegate.findUnique.mockResolvedValue({ isActive: false })
    await expect(authService.assertActiveUser("u1")).rejects.toMatchObject({
      statusCode: 401,
      code: "ACCOUNT_DISABLED",
    })
  })

  it("login throws 401 INVALID_CREDENTIALS for an unknown email", async () => {
    userDelegate.findUnique.mockResolvedValue(null)
    await expect(
      authService.login({ email: "missing@example.com", password: "Password123!" }),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
    })
  })
})
