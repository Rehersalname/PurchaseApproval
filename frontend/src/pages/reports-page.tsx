import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { queryKeys } from "@/features/queues/query-keys"
import {
  snapshotOmLabel,
  snapshotPurchasingLabel,
  snapshotReviewLabel,
} from "@/features/reports/snapshot-label"
import { api, ApiError, buildQuery } from "@/lib/api-client"
import {
  formatYangon,
  isoToYangonLocalInput,
  yangonLocalToIso,
  yangonLocalToIsoEndOfMinute,
  yangonMonthStartLocal,
} from "@/lib/datetime"
import { downloadCsv } from "@/lib/download"
import type { ReportsResponse } from "@/types/api"

function defaultPeriod() {
  const nowIso = new Date().toISOString()
  return {
    from: yangonMonthStartLocal(nowIso),
    to: isoToYangonLocalInput(nowIso),
  }
}

export function ReportsPage() {
  const { t } = useTranslation()
  const initial = useMemo(() => defaultPeriod(), [])
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const [applied, setApplied] = useState(initial)
  const [exportError, setExportError] = useState<string | null>(null)

  const fromIso = yangonLocalToIso(applied.from)
  const toIso = yangonLocalToIsoEndOfMinute(applied.to)

  const reportsQuery = useQuery({
    queryKey: queryKeys.reports.list(fromIso, toIso),
    queryFn: () =>
      api.get<ReportsResponse>(
        `/api/v1/reports${buildQuery({ from: fromIso, to: toIso })}`,
      ),
  })

  async function exportCsv() {
    setExportError(null)
    try {
      await downloadCsv(
        `/api/v1/reports/export${buildQuery({ from: fromIso, to: toIso })}`,
        "reports.csv",
      )
    } catch (error) {
      setExportError(
        error instanceof ApiError ? error.message : t("requests.exportFailed"),
      )
    }
  }

  const items = reportsQuery.data?.items ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("reports.title")}
        description={t("reports.description")}
        actions={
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
        }
      />

      {exportError ? (
        <p role="alert" className="text-sm text-destructive">
          {exportError}
        </p>
      ) : null}

      <form
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault()
          setApplied({ from, to })
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="from">{t("reports.from")}</Label>
          <Input
            id="from"
            type="datetime-local"
            className="min-h-10"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="to">{t("reports.to")}</Label>
          <Input
            id="to"
            type="datetime-local"
            className="min-h-10"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" className="min-h-10">
            {t("reports.applyPeriod")}
          </Button>
        </div>
      </form>

      {reportsQuery.data ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title={t("reports.closedPurchases")}
            value={String(reportsQuery.data.totals.count)}
          />
          <MetricCard
            title={t("reports.ongoingPurchases")}
            value={String(reportsQuery.data.totals.ongoingCount)}
          />
          <MetricCard
            title={t("reports.overBudgetCount")}
            value={String(reportsQuery.data.totals.overBudgetCount)}
          />
          <MetricCard
            title={t("reports.withinBudgetCount")}
            value={String(reportsQuery.data.totals.withinBudgetCount)}
          />
        </section>
      ) : null}

      <QueryStatus
        isPending={reportsQuery.isPending}
        isError={reportsQuery.isError}
        isFetching={reportsQuery.isFetching}
        errorMessage={reportsQuery.error?.message}
        isEmpty={items.length === 0}
        emptyLabel={t("query.emptyReports")}
        pendingLabel={t("common.loading")}
        onRetry={() => {
          void reportsQuery.refetch()
        }}
      >
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t("requests.number")}</th>
                <th className="px-3 py-2 font-medium">{t("reports.date")}</th>
                <th className="px-3 py-2 font-medium">{t("requests.descriptionLabel")}</th>
                <th className="px-3 py-2 font-medium">{t("requests.outlet")}</th>
                <th className="px-3 py-2 font-medium">{t("reports.operationManager")}</th>
                <th className="px-3 py-2 font-medium">{t("reports.boss")}</th>
                <th className="px-3 py-2 font-medium">{t("reports.financeManager")}</th>
                <th className="px-3 py-2 font-medium">{t("reports.purchasing")}</th>
                <th className="px-3 py-2 font-medium">{t("requests.status")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap font-medium">
                    {item.requestNumber}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {formatYangon(item.createdAt)}
                  </td>
                  <td className="px-3 py-2">
                    <Link
                      to={`/requests/${item.id}`}
                      className="font-medium hover:underline"
                    >
                      {item.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{item.outletName}</td>
                  <td className="px-3 py-2">
                    {snapshotOmLabel(item.operationManager, (key) => t(key))}
                  </td>
                  <td className="px-3 py-2">
                    {snapshotReviewLabel(item.boss, (key) => t(key))}
                  </td>
                  <td className="px-3 py-2">
                    {snapshotReviewLabel(item.finance, (key) => t(key))}
                  </td>
                  <td className="px-3 py-2">
                    {snapshotPurchasingLabel(item.purchasing, (key) => t(key))}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={item.status} displayStatus={item.displayStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryStatus>
    </div>
  )
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-xl font-semibold">{value}</CardContent>
    </Card>
  )
}
