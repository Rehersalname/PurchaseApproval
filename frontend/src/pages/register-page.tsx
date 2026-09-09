import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { RegisterForm } from "@/features/auth/register-form"

export function RegisterPage() {
  const { t } = useTranslation()

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>
          <h1 className="font-heading text-2xl">{t("auth.registerTitle")}</h1>
        </CardTitle>
        <CardDescription>{t("auth.registerHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <RegisterForm />
      </CardContent>
    </Card>
  )
}
