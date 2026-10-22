import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { isConcernedActor } from "@/features/requests/concerned-actor"
import { formatYangon } from "@/lib/datetime"
import { formatMmk } from "@/lib/money"
import { cn } from "@/lib/utils"
import type { PurchaseRequest, User } from "@/types/api"

export function RequestsTable({
  items,
  user,
}: {
  items: PurchaseRequest[]
  user: User | null
}) {
  const { t } = useTranslation()

  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[48rem] text-left text-sm">
        <thead className="bg-muted/60 text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">{t("requests.number")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.titleLabel")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.outlet")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.status")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.budgetAmount")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.amount")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.created")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.updated")}</th>
            <th className="px-3 py-2 font-medium">{t("requests.closed")}</th>
            <th className="px-3 py-2 font-medium">{t("common.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-t">
              <td className="px-3 py-2 whitespace-nowrap font-medium">{item.requestNumber}</td>
              <td className="px-3 py-2">
                <Link to={`/requests/${item.id}`} className="font-medium hover:underline">
                  {item.title}
                </Link>
              </td>
              <td className="px-3 py-2">{item.outletName}</td>
              <td className="px-3 py-2">
                  <StatusBadge status={item.status} displayStatus={item.displayStatus} />
              </td>
              <td className="px-3 py-2">{formatMmk(item.budgetAmount)}</td>
              <td className="px-3 py-2">
                {item.amount === null ? t("common.none") : formatMmk(item.amount)}
              </td>
              <td className="px-3 py-2">{formatYangon(item.createdAt)}</td>
              <td className="px-3 py-2">{formatYangon(item.updatedAt)}</td>
              <td className="px-3 py-2">
                {item.closedAt ? formatYangon(item.closedAt) : t("common.none")}
              </td>
              <td className="px-3 py-2">
                {isConcernedActor(item, user) ? (
                  <Link
                    to={`/requests/${item.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-10")}
                  >
                    {t("common.takeAction")}
                  </Link>
                ) : (
                  <Link
                    to={`/requests/${item.id}`}
                    className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "min-h-10")}
                  >
                    {t("common.view")}
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
