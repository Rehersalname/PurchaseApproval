import type { TFunction, i18n } from "i18next"
import type { Role } from "./role"

declare global {
  namespace Express {
    interface Request {
      userId?: string
      role?: Role
      t: TFunction
      language: string
      languages: string[]
      i18n: i18n
    }
  }
}

export {}
