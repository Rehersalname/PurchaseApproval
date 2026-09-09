import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type QueryStatusProps = {
  isPending: boolean
  isError: boolean
  isFetching: boolean
  errorMessage?: string
  isEmpty: boolean
  onRetry: () => void
  pendingLabel?: string
  emptyLabel?: string
  emptyDescription?: string
  children: ReactNode
}

export function QueryStatus({
  isPending,
  isError,
  isFetching,
  errorMessage,
  isEmpty,
  onRetry,
  pendingLabel,
  emptyLabel,
  emptyDescription,
  children,
}: QueryStatusProps) {
  const { t } = useTranslation()

  if (isPending) {
    return (
      <div role="status" className="space-y-3">
        <p>{pendingLabel ?? t("query.loadingQueue")}</p>
        <div className="space-y-2" aria-hidden="true">
          <div className="h-16 animate-pulse rounded-xl bg-muted" />
          <div className="h-16 animate-pulse rounded-xl bg-muted" />
          <div className="h-16 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
        <p className="text-sm text-destructive">{errorMessage}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 min-h-10"
          onClick={onRetry}
        >
          {t("common.retry")}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {isFetching ? (
        <p className="text-sm text-muted-foreground">{t("query.updating")}</p>
      ) : null}
      {isEmpty ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center">
          <p className="font-medium">{emptyLabel ?? t("query.empty")}</p>
          {emptyDescription ? (
            <p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p>
          ) : null}
        </div>
      ) : (
        <div className={cn(isFetching && "opacity-95")}>{children}</div>
      )}
    </div>
  )
}
