import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useAuth } from "@/features/auth/use-auth"
import { queryKeys } from "@/features/queues/query-keys"
import { countActionable } from "@/features/requests/concerned-actor"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import type { PurchaseRequestListResponse } from "@/types/api"

export function HomePage() {
  const { t } = useTranslation()
  const { user, isAuthenticated } = useAuth()
  const listQuery = useQuery({
    queryKey: queryKeys.purchaseRequests.list({}),
    queryFn: () => api.get<PurchaseRequestListResponse>("/api/v1/purchase-requests"),
    enabled: isAuthenticated,
  })

  const actionable = countActionable(listQuery.data?.items ?? [], user)

  return (
    <div>
      <PageHeader title={t("home.title")} description={t("home.description")} />

      {!isAuthenticated ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("home.actionableTitle")}</CardTitle>
            <CardDescription>{t("home.guestHint")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link to="/login" className={cn(buttonVariants(), "min-h-10")}>
              {t("nav.login")}
            </Link>
            <Link
              to="/register"
              className={cn(buttonVariants({ variant: "outline" }), "min-h-10")}
            >
              {t("nav.register")}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <QueryStatus
          isPending={listQuery.isPending}
          isError={listQuery.isError}
          isFetching={listQuery.isFetching}
          errorMessage={listQuery.error?.message}
          isEmpty={false}
          onRetry={() => {
            void listQuery.refetch()
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("home.actionableTitle")}</CardTitle>
                <CardDescription>
                  {actionable === 0
                    ? t("home.actionableEmpty")
                    : t("home.actionableCount", { count: actionable })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link to="/requests" className={cn(buttonVariants(), "min-h-10")}>
                  {t("home.openRequests")}
                </Link>
              </CardContent>
            </Card>
            {user?.role === "BUYER" ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t("nav.newRequest")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Link
                    to="/requests/new"
                    className={cn(buttonVariants({ variant: "outline" }), "min-h-10")}
                  >
                    {t("nav.newRequest")}
                  </Link>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </QueryStatus>
      )}
    </div>
  )
}
