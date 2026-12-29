export const ROLES = [
  "OPERATION_MANAGER",
  "BOSS",
  "FINANCE_MANAGER",
  "PURCHASING",
  "ADMIN",
] as const

export type Role = (typeof ROLES)[number]

export const AUTHENTICATED_ROLES: Role[] = [...ROLES]
