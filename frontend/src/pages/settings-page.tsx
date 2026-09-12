import { useTranslation } from "react-i18next"
import { ModeToggle } from "@/components/mode-toggle"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function SettingsPage() {
  const { t } = useTranslation()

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
    </div>
  )
}
