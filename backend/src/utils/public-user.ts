export type PublicUser = {
  id: string
  name: string
  email: string
  role: string
  isActive: boolean
}

export function toPublicUser(user: {
  id: string
  name: string
  email: string
  role: string
  isActive: boolean
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  }
}
