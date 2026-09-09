export const ROLES = ["BUYER", "MANAGER", "BOSS", "ADMIN"] as const

export type Role = (typeof ROLES)[number]

export const AUTHENTICATED_ROLES: Role[] = [...ROLES]
