import type { ReactNode } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatYangon } from "@/lib/datetime"
import { formatMmk } from "@/lib/money"
import type { PurchaseRequest } from "@/types/api"

export type QueueCardProps = {
  item: PurchaseRequest
  actions?: ReactNode
}

export function QueueCard({ item, actions }: QueueCardProps) {
  const { t } = useTranslation()

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{item.requestNumber}</p>
            <CardTitle>
              <Link
                to={`/requests/${item.id}`}
                className="hover:underline"
              >
                {item.title}
              </Link>
            </CardTitle>
          </div>
          <StatusBadge status={item.status} displayStatus={item.displayStatus} />
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          {t("requests.submitter")}: {item.submitterName}
        </p>
        <p>
          {t("requests.budgetAmount")}: {formatMmk(item.budgetAmount)}
        </p>
        {item.amount !== null ? (
          <p>
            {t("requests.amount")}: {formatMmk(item.amount)}
          </p>
        ) : null}
        <p className="text-muted-foreground">
          {t("requests.created")}: {formatYangon(item.createdAt)}
        </p>
        <p className="text-muted-foreground">
          {t("requests.updated")}: {formatYangon(item.updatedAt)}
        </p>
        <p className="text-muted-foreground">
          {t("requests.closed")}:{" "}
          {item.closedAt ? formatYangon(item.closedAt) : t("common.none")}
        </p>
        {actions ? <div className="pt-2">{actions}</div> : null}
      </CardContent>
    </Card>
  )
}
