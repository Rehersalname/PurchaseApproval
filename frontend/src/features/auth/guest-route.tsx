import { Navigate, Outlet } from "react-router"
import { useTranslation } from "react-i18next"
import { useAuth } from "@/features/auth/use-auth"

export function GuestRoute() {
  const { t } = useTranslation()
  const { isAuthenticated, isReady } = useAuth()

  if (!isReady) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        {t("common.loading")}
      </p>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
