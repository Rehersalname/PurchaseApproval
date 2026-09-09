import { Navigate, Outlet } from "react-router"
import { useTranslation } from "react-i18next"
import { useAuth } from "@/features/auth/use-auth"
import type { Role } from "@/types/api"

export function RoleRoute({ allow }: { allow: Role[] }) {
  const { t } = useTranslation()
  const { user, isReady, isAuthenticated } = useAuth()

  if (!isReady) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        {t("common.loading")}
      </p>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!user || !allow.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
