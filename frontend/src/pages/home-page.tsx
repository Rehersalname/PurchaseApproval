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
import { usePurchaseRequests } from "@/features/queues/use-queue"
import { cn } from "@/lib/utils"

export function HomePage() {
  const { t } = useTranslation()
  const { user, isAuthenticated } = useAuth()
  const listQuery = usePurchaseRequests({}, { enabled: isAuthenticated })

  const actionable = listQuery.actionableCount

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
          </CardContent>
        </Card>
      ) : (
        <QueryStatus
          isPending={listQuery.isPending}
          isError={listQuery.isError}
          isFetching={listQuery.isFetching && !listQuery.isFetchingNextPage}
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
            {user?.role === "OPERATION_MANAGER" ? (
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
