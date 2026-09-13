import { useEffect, useState } from "react"
import { ImageLightbox } from "@/components/image-lightbox"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return "?"
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  const first = parts[0]?.[0] ?? ""
  const last = parts[parts.length - 1]?.[0] ?? ""
  return `${first}${last}`.toUpperCase()
}

export function UserAvatar({
  avatarUrl,
  name,
  size = "default",
  className,
  enlargeable = false,
}: {
  avatarUrl: string | null
  name: string
  size?: "sm" | "default" | "lg"
  className?: string
  enlargeable?: boolean
}) {
  const [src, setSrc] = useState<string | null>(null)
  const initials = getInitials(name)

  useEffect(() => {
    let objectUrl: string | undefined
    let cancelled = false

    async function load() {
      if (!avatarUrl) {
        setSrc((current) => (current === null ? current : null))
        return
      }

      try {
        const blob = await api.getBlob(avatarUrl)
        objectUrl = URL.createObjectURL(blob)
        if (!cancelled) {
          setSrc(objectUrl)
        } else {
          URL.revokeObjectURL(objectUrl)
        }
      } catch {
        if (!cancelled) {
          setSrc(null)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [avatarUrl])

  const avatar = (
    <Avatar
      size={size}
      className={cn(
        size === "lg" && "size-24 data-[size=lg]:size-24",
        className,
      )}
      aria-label={name}
    >
      {src ? <AvatarImage src={src} alt={name} /> : null}
      <AvatarFallback delay={0} className={size === "lg" ? "text-2xl" : undefined}>
        {initials}
      </AvatarFallback>
    </Avatar>
  )

  if (enlargeable && src) {
    return (
      <ImageLightbox src={src} alt={name} triggerClassName="rounded-full">
        {avatar}
      </ImageLightbox>
    )
  }

  return avatar
}
