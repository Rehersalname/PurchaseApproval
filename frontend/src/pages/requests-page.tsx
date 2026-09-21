import { useMemo, useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { LoadMore } from "@/components/load-more"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/features/auth/use-auth"
import { QueueList } from "@/features/queues/queue-list"
import { usePurchaseRequests } from "@/features/queues/use-queue"
import { isConcernedActor } from "@/features/requests/concerned-actor"
import { RequestsTable } from "@/features/requests/requests-table"
import { downloadCsv } from "@/lib/download"
import { yangonLocalToIso } from "@/lib/datetime"
import { ApiError, buildQuery } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import type { PurchaseRequestListFilters, PurchaseRequestStatus } from "@/types/api"

const STATUSES: PurchaseRequestStatus[] = [
  "SUBMITTED",
  "PENDING_BOSS",
  "PENDING_FINANCE",
  "APPROVED_READY",
  "RECEIPT_LOGGED",
  "VARIANCE_REVIEW",
  "CLOSED",
  "WITHDRAWN",
]

export function RequestsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [exportError, setExportError] = useState<string | null>(null)

  const filters = useMemo(() => {
    const rawStatus = searchParams.get("status") ?? ""
    const status: PurchaseRequestStatus | "" = STATUSES.includes(
      rawStatus as PurchaseRequestStatus,
    )
      ? (rawStatus as PurchaseRequestStatus)
      : ""
    return {
      status,
      from: searchParams.get("from") ?? searchParams.get("createdFrom") ?? "",
      to: searchParams.get("to") ?? searchParams.get("createdTo") ?? "",
    }
  }, [searchParams])

  const apiFilters: PurchaseRequestListFilters = {
    status: filters.status === "" ? undefined : filters.status,
    createdFrom: filters.from ? yangonLocalToIso(filters.from) : undefined,
    createdTo: filters.to ? yangonLocalToIso(filters.to) : undefined,
  }

  const listQuery = usePurchaseRequests(apiFilters)

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const key of ["status", "from", "to"]) {
      const value = String(data.get(key) ?? "")
      if (value) {
        next.set(key, value)
      }
    }
    setSearchParams(next)
  }

  async function exportCsv() {
    setExportError(null)
    try {
      await downloadCsv(
        `/api/v1/purchase-requests/export${buildQuery({
          status: apiFilters.status,
          createdFrom: apiFilters.createdFrom,
          createdTo: apiFilters.createdTo,
        })}`,
        "purchase-requests.csv",
      )
    } catch (error) {
      setExportError(
        error instanceof ApiError ? error.message : t("requests.exportFailed"),
      )
    }
  }

  const items = listQuery.items

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("requests.title")}
        description={t("requests.description")}
        actions={
          <div className="flex flex-wrap gap-2">
            {user?.role === "OPERATION_MANAGER" ? (
              <Link to="/requests/new" className={cn(buttonVariants(), "min-h-10")}>
                {t("nav.newRequest")}
              </Link>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="min-h-10"
              onClick={() => {
                void exportCsv()
              }}
            >
              {t("common.exportCsv")}
            </Button>
          </div>
        }
      />

      {exportError ? (
        <p role="alert" className="text-sm text-destructive">
          {exportError}
        </p>
      ) : null}

      <form
        key={searchParams.toString()}
        className="space-y-3 rounded-xl border bg-card p-4"
        onSubmit={applyFilters}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <FilterDate id="from" label={t("requests.from")} defaultValue={filters.from} />
          <FilterDate id="to" label={t("requests.to")} defaultValue={filters.to} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="status">{t("requests.status")}</Label>
            <select
              id="status"
              name="status"
              defaultValue={filters.status ?? ""}
              className="min-h-10 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            >
              <option value="">{t("requests.allStatuses")}</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`status.${status}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" className="min-h-10">
              {t("requests.applyFilters")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-10"
              onClick={() => setSearchParams({})}
            >
              {t("requests.clearFilters")}
            </Button>
          </div>
        </div>
      </form>

      <QueryStatus
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        isFetching={listQuery.isFetching && !listQuery.isFetchingNextPage}
        errorMessage={listQuery.error?.message}
        isEmpty={items.length === 0}
        emptyLabel={t("query.emptyRequests")}
        emptyDescription={t("query.emptyRequestsHint")}
        pendingLabel={t("query.loadingQueue")}
        onRetry={() => {
          void listQuery.refetch()
        }}
      >
        <div className="space-y-4">
          <div className="md:hidden">
            <QueueList
              items={items}
              renderActions={(item) =>
                isConcernedActor(item, user) ? (
                  <Link
                    to={`/requests/${item.id}`}
                    className={cn(buttonVariants({ variant: "outline" }), "min-h-10")}
                  >
                    {t("common.takeAction")}
                  </Link>
                ) : null
              }
            />
          </div>
          <div className="hidden md:block">
            <RequestsTable items={items} user={user} />
          </div>
          <LoadMore
            hasNextPage={Boolean(listQuery.hasNextPage)}
            isFetchingNextPage={listQuery.isFetchingNextPage}
            onLoadMore={() => {
              void listQuery.fetchNextPage()
            }}
          />
        </div>
      </QueryStatus>
    </div>
  )
}

function FilterDate({
  id,
  label,
  defaultValue,
}: {
  id: string
  label: string
  defaultValue?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        type="datetime-local"
        className="min-h-10"
        defaultValue={defaultValue}
      />
    </div>
  )
}
