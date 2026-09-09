import { useTranslation } from "react-i18next"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/features/auth/use-auth"

export function ProfilePage() {
  const { t } = useTranslation()
  const { user } = useAuth()

  return (
    <div>
      <PageHeader title={t("profile.title")} description={t("profile.description")} />
      <Card>
        <CardContent className="space-y-3 pt-(--card-spacing)">
          <p>
            <span className="text-muted-foreground">{t("profile.name")}: </span>
            {user?.name}
          </p>
          <p>
            <span className="text-muted-foreground">{t("profile.email")}: </span>
            {user?.email}
          </p>
          <p>
            <span className="text-muted-foreground">{t("profile.role")}: </span>
            {user ? t(`role.${user.role}`) : null}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
