import { Navigate, Outlet, useLocation } from "react-router"
import { useTranslation } from "react-i18next"
import { useAuth } from "@/features/auth/use-auth"

export function ProtectedRoute() {
  const { t } = useTranslation()
  const { isAuthenticated, isReady } = useAuth()
  const location = useLocation()

  if (!isReady) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        {t("common.loading")}
      </p>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
