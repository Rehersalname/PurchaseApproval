export type PublicUser = {
  id: string
  name: string
  email: string
  role: string
  isActive: boolean
  avatarUrl: string | null
}

export function publicAvatarUrl(
  userId: string | null | undefined,
  stored: string | null | undefined,
): string | null {
  if (!userId || !stored) {
    return null
  }
  return `/api/v1/users/${userId}/avatar-file`
}

export function toPublicUser(user: {
  id: string
  name: string
  email: string
  role: string
  isActive: boolean
  avatarUrl?: string | null
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    avatarUrl: publicAvatarUrl(user.id, user.avatarUrl),
  }
}
