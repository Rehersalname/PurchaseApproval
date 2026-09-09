import { useMemo, useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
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
import { buildQuery } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import type { PurchaseRequestListFilters, PurchaseRequestStatus } from "@/types/api"

const STATUSES: PurchaseRequestStatus[] = [
  "SUBMITTED",
  "PENDING_MANAGER",
  "PENDING_BOSS",
  "APPROVED_READY",
  "RECEIPT_LOGGED",
  "FINANCE_REVIEW",
  "MANUAL_REVIEW",
  "CLOSED",
]

export function RequestsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [exportError, setExportError] = useState<string | null>(null)

  const filters = useMemo<PurchaseRequestListFilters>(
    () => ({
      status: (searchParams.get("status") as PurchaseRequestStatus | null) ?? "",
      createdFrom: searchParams.get("createdFrom") ?? "",
      createdTo: searchParams.get("createdTo") ?? "",
      updatedFrom: searchParams.get("updatedFrom") ?? "",
      updatedTo: searchParams.get("updatedTo") ?? "",
      closedFrom: searchParams.get("closedFrom") ?? "",
      closedTo: searchParams.get("closedTo") ?? "",
    }),
    [searchParams],
  )

  const apiFilters: PurchaseRequestListFilters = {
    status: filters.status || undefined,
    createdFrom: filters.createdFrom ? yangonLocalToIso(filters.createdFrom) : undefined,
    createdTo: filters.createdTo ? yangonLocalToIso(filters.createdTo) : undefined,
    updatedFrom: filters.updatedFrom ? yangonLocalToIso(filters.updatedFrom) : undefined,
    updatedTo: filters.updatedTo ? yangonLocalToIso(filters.updatedTo) : undefined,
    closedFrom: filters.closedFrom ? yangonLocalToIso(filters.closedFrom) : undefined,
    closedTo: filters.closedTo ? yangonLocalToIso(filters.closedTo) : undefined,
  }

  const listQuery = usePurchaseRequests(apiFilters)

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const key of [
      "status",
      "createdFrom",
      "createdTo",
      "updatedFrom",
      "updatedTo",
      "closedFrom",
      "closedTo",
    ]) {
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
          updatedFrom: apiFilters.updatedFrom,
          updatedTo: apiFilters.updatedTo,
          closedFrom: apiFilters.closedFrom,
          closedTo: apiFilters.closedTo,
        })}`,
        "purchase-requests.csv",
      )
    } catch {
      setExportError(t("requests.exportFailed"))
    }
  }

  const items = listQuery.data?.items ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("requests.title")}
        description={t("requests.description")}
        actions={
          <div className="flex flex-wrap gap-2">
            {user?.role === "BUYER" ? (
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
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={applyFilters}
      >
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
        <FilterDate id="createdFrom" label={t("requests.createdFrom")} defaultValue={filters.createdFrom} />
        <FilterDate id="createdTo" label={t("requests.createdTo")} defaultValue={filters.createdTo} />
        <FilterDate id="updatedFrom" label={t("requests.updatedFrom")} defaultValue={filters.updatedFrom} />
        <FilterDate id="updatedTo" label={t("requests.updatedTo")} defaultValue={filters.updatedTo} />
        <FilterDate id="closedFrom" label={t("requests.closedFrom")} defaultValue={filters.closedFrom} />
        <FilterDate id="closedTo" label={t("requests.closedTo")} defaultValue={filters.closedTo} />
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
      </form>

      <QueryStatus
        isPending={listQuery.isPending}
        isError={listQuery.isError}
        isFetching={listQuery.isFetching}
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
