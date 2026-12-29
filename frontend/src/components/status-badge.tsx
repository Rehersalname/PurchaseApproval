import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import type { DisplayStatusCode, PurchaseRequest, PurchaseRequestStatus } from "@/types/api"

const STATUS_CLASS: Record<DisplayStatusCode, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  NEEDS_REVISE: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  SUBMITTED: "bg-muted text-muted-foreground",
  PENDING_BOSS: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  PENDING_FINANCE: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
  APPROVED_READY: "bg-teal-100 text-teal-950 dark:bg-teal-950 dark:text-teal-100",
  RECEIPT_LOGGED: "bg-muted text-muted-foreground",
  VARIANCE_REVIEW: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  BOSS_ACKNOWLEDGED: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  FINANCE_ACKNOWLEDGED: "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  BOSS_AND_FINANCE_ACKNOWLEDGED:
    "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  CLOSED: "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
  WITHDRAWN: "bg-muted text-muted-foreground",
}

function resolveDisplayStatus(
  status: PurchaseRequestStatus,
  displayStatus?: DisplayStatusCode,
): DisplayStatusCode {
  return displayStatus ?? status
}

export function StatusBadge({
  status,
  displayStatus,
}: {
  status: PurchaseRequestStatus
  displayStatus?: DisplayStatusCode
}) {
  const { t } = useTranslation()
  const code = resolveDisplayStatus(status, displayStatus)
  const label = t(`status.${code}`)

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_CLASS[code],
      )}
    >
      {label}
    </span>
  )
}

export function RequestStatusBadge({ request }: { request: PurchaseRequest }) {
  return <StatusBadge status={request.status} displayStatus={request.displayStatus} />
}
