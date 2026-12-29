import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { ImageLightbox } from "@/components/image-lightbox"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { UserAvatar } from "@/components/user-avatar"
import { useAuth } from "@/features/auth/use-auth"
import { api, ApiError } from "@/lib/api-client"
import { compressAvatar } from "@/lib/compress-avatar"
import type { UserResponse } from "@/types/api"

export function ProfilePage() {
  const { t } = useTranslation()
  const { user, setUser, refreshUser } = useAuth()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  if (!user) {
    return null
  }

  const account = user

  async function handleFileChange(file: File | undefined) {
    if (!file) {
      return
    }

    setErrorMessage(null)
    setCompressing(true)
    try {
      const compressed = await compressAvatar(file)
      const nextPreview = URL.createObjectURL(compressed)
      setPreviewUrl((current) => {
        if (current) {
          URL.revokeObjectURL(current)
        }
        return nextPreview
      })
      setCompressing(false)

      const formData = new FormData()
      formData.set("avatar", compressed)
      setBusy(true)
      const data = await api.postForm<UserResponse>("/api/v1/users/me/avatar", formData)
      setUser(data.user)
    } catch (error) {
      setPreviewUrl((current) => {
        if (current) {
          URL.revokeObjectURL(current)
        }
        return null
      })
      setErrorMessage(
        error instanceof ApiError || error instanceof Error
          ? error.message
          : t("profile.uploadFailed"),
      )
    } finally {
      setCompressing(false)
      setBusy(false)
    }
  }

  async function handleRemove() {
    setErrorMessage(null)
    setBusy(true)
    try {
      await api.delete<void>("/api/v1/users/me/avatar")
      setPreviewUrl((current) => {
        if (current) {
          URL.revokeObjectURL(current)
        }
        return null
      })
      setUser({ ...account, avatarUrl: null })
      await refreshUser()
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError || error instanceof Error
          ? error.message
          : t("profile.removeFailed"),
      )
    } finally {
      setBusy(false)
    }
  }

  const hasPicture = Boolean(account.avatarUrl) || Boolean(previewUrl)

  return (
    <div>
      <PageHeader title={t("profile.title")} description={t("profile.description")} />
      <Card className="max-w-xl">
        <CardContent className="space-y-6 pt-(--card-spacing)">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {previewUrl ? (
              <ImageLightbox
                src={previewUrl}
                alt={t("profile.picturePreview")}
                className="size-24 rounded-full border object-cover"
                triggerClassName="rounded-full"
              />
            ) : (
              <UserAvatar
                avatarUrl={account.avatarUrl}
                name={account.name}
                size="lg"
                enlargeable
              />
            )}
            <div className="space-y-3">
              <p>
                <span className="text-muted-foreground">{t("profile.name")}: </span>
                {account.name}
              </p>
              <p>
                <span className="text-muted-foreground">{t("profile.email")}: </span>
                {account.email}
              </p>
              <p>
                <span className="text-muted-foreground">{t("profile.role")}: </span>
                {t(`role.${account.role}`)}
              </p>
            </div>
          </div>

          {errorMessage ? (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label htmlFor="avatar">{t("profile.picture")}</Label>
            <Input
              id="avatar"
              type="file"
              accept="image/*"
              className="min-h-10"
              disabled={compressing || busy}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ""
                void handleFileChange(file)
              }}
            />
            {compressing ? (
              <p role="status" className="text-sm text-muted-foreground">
                {t("profile.compressing")}
              </p>
            ) : null}
          </div>

          {hasPicture ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-10"
              disabled={busy || compressing}
              onClick={() => {
                void handleRemove()
              }}
            >
              {t("profile.removePicture")}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
