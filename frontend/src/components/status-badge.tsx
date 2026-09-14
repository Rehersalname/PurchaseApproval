import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import type { PurchaseRequestStatus } from "@/types/api"

const STATUS_CLASS: Record<PurchaseRequestStatus, string> = {
  SUBMITTED: "bg-muted text-muted-foreground",
  PENDING_MANAGER: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
  PENDING_BOSS: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  APPROVED_READY: "bg-teal-100 text-teal-950 dark:bg-teal-950 dark:text-teal-100",
  RECEIPT_LOGGED: "bg-muted text-muted-foreground",
  VARIANCE_REVIEW: "bg-muted text-muted-foreground",
  MANUAL_REVIEW: "bg-orange-100 text-orange-950 dark:bg-orange-950 dark:text-orange-100",
  CLOSED: "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
}

export function StatusBadge({ status }: { status: PurchaseRequestStatus }) {
  const { t } = useTranslation()
  const label = t(`status.${status}`)

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_CLASS[status],
      )}
    >
      {label}
    </span>
  )
}
