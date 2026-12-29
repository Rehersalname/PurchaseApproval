import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ModeToggle } from "@/components/mode-toggle"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from "@/features/auth/schemas"
import { api, ApiError } from "@/lib/api-client"
import type { ChangePasswordBody } from "@/types/api"

export function SettingsPage() {
  const { t } = useTranslation()
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [pendingPassword, setPendingPassword] = useState<ChangePasswordBody | null>(
    null,
  )

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  const changePassword = useMutation({
    mutationFn: (body: ChangePasswordBody) =>
      api.post<void, ChangePasswordBody>("/api/v1/users/me/password", body),
    onSuccess: () => {
      setPasswordError(null)
      setPasswordMessage(t("settings.passwordChanged"))
      form.reset()
    },
    onError: (error) => {
      setPasswordMessage(null)
      setPasswordError(
        error instanceof ApiError ? error.message : t("settings.passwordFailed"),
      )
    },
  })

  return (
    <div className="space-y-6">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />

      <Card>
        <CardHeader>
          <CardTitle>{t("theme.label")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ModeToggle />
        </CardContent>
      </Card>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>{t("settings.passwordTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            className="grid gap-3"
            onSubmit={(event) => {
              void form.handleSubmit((values) =>
                setPendingPassword({
                  currentPassword: values.currentPassword,
                  newPassword: values.newPassword,
                }),
              )(event)
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="currentPassword">{t("settings.currentPassword")}</Label>
              <Input
                id="currentPassword"
                type="password"
                className="min-h-10"
                autoComplete="current-password"
                {...form.register("currentPassword")}
              />
              {form.formState.errors.currentPassword ? (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.currentPassword.message}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="newPassword">{t("settings.newPassword")}</Label>
              <Input
                id="newPassword"
                type="password"
                className="min-h-10"
                autoComplete="new-password"
                {...form.register("newPassword")}
              />
              {form.formState.errors.newPassword ? (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.newPassword.message}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirmPassword">{t("settings.confirmPassword")}</Label>
              <Input
                id="confirmPassword"
                type="password"
                className="min-h-10"
                autoComplete="new-password"
                {...form.register("confirmPassword")}
              />
              {form.formState.errors.confirmPassword ? (
                <p role="alert" className="text-sm text-destructive">
                  {form.formState.errors.confirmPassword.message}
                </p>
              ) : null}
            </div>
            {passwordError ? (
              <p role="alert" className="text-sm text-destructive">
                {passwordError}
              </p>
            ) : null}
            {passwordMessage ? (
              <p role="status" className="text-sm text-muted-foreground">
                {passwordMessage}
              </p>
            ) : null}
            <Button type="submit" className="min-h-10" disabled={changePassword.isPending}>
              {t("settings.changePassword")}
            </Button>
          </form>
          <ConfirmDialog
            open={pendingPassword !== null}
            onOpenChange={(open) => {
              if (!open) {
                setPendingPassword(null)
              }
            }}
            title={t("confirm.changePassword")}
            pending={changePassword.isPending}
            onConfirm={() => {
              if (pendingPassword) {
                changePassword.mutate(pendingPassword)
              }
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("settings.displayTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 text-sm text-muted-foreground">
            <li>{t("settings.displayTime")}</li>
            <li>{t("settings.displayCurrency")}</li>
            <li>{t("settings.displayLanguage")}</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
