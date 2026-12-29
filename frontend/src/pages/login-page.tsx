import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { NaraMark } from "@/components/nara-mark"
import { LoginForm } from "@/features/auth/login-form"

export function LoginPage() {
  const { t } = useTranslation()

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <div className="mb-2 flex items-center gap-2">
          <NaraMark className="size-8" />
          <span className="font-heading text-base font-semibold tracking-wide">
            {t("app.name")}
          </span>
        </div>
        <CardTitle>
          <h1 className="font-heading text-2xl">{t("auth.loginTitle")}</h1>
        </CardTitle>
        <CardDescription>{t("auth.loginHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
    </Card>
  )
}
