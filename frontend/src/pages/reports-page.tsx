import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { queryKeys } from "@/features/queues/query-keys"
import { api, buildQuery } from "@/lib/api-client"
import { formatYangon, isoToYangonLocalInput, yangonLocalToIso } from "@/lib/datetime"
import { downloadCsv } from "@/lib/download"
import { formatMmk } from "@/lib/money"
import type { FinanceReportsResponse, FinanceSummaryResponse } from "@/types/api"

function defaultPeriod() {
  const now = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0))
  return {
    from: isoToYangonLocalInput(start.toISOString()),
    to: isoToYangonLocalInput(now.toISOString()),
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
  const toIso = yangonLocalToIso(applied.to)

  const summaryQuery = useQuery({
    queryKey: queryKeys.finance.summary,
    queryFn: () => api.get<FinanceSummaryResponse>("/api/v1/finance/summary"),
  })

  const reportsQuery = useQuery({
    queryKey: queryKeys.finance.reports(fromIso, toIso),
    queryFn: () =>
      api.get<FinanceReportsResponse>(
        `/api/v1/finance/reports${buildQuery({ from: fromIso, to: toIso })}`,
      ),
  })

  async function exportCsv() {
    setExportError(null)
    try {
      await downloadCsv(
        `/api/v1/finance/reports/export${buildQuery({ from: fromIso, to: toIso })}`,
        "finance-report.csv",
      )
    } catch {
      setExportError(t("requests.exportFailed"))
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

      <QueryStatus
        isPending={summaryQuery.isPending}
        isError={summaryQuery.isError}
        isFetching={summaryQuery.isFetching}
        errorMessage={summaryQuery.error?.message}
        isEmpty={false}
        pendingLabel={t("common.loading")}
        onRetry={() => {
          void summaryQuery.refetch()
        }}
      >
        <section className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            title={t("reports.cash")}
            value={formatMmk(summaryQuery.data?.cashBalance ?? 0)}
          />
          <MetricCard
            title={t("reports.cashEquivalents")}
            value={formatMmk(summaryQuery.data?.cashEquivalentsBalance ?? 0)}
          />
          <MetricCard
            title={t("reports.combined")}
            value={formatMmk(summaryQuery.data?.combinedLiquidity ?? 0)}
          />
        </section>
      </QueryStatus>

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
        <section className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            title={t("reports.totalOutflow")}
            value={formatMmk(reportsQuery.data?.totals.totalActual ?? 0)}
          />
          <MetricCard
            title={t("reports.overBudgetCount")}
            value={String(reportsQuery.data?.totals.overBudgetCount ?? 0)}
          />
          <MetricCard
            title={t("reports.budgetVsActual")}
            value={`${formatMmk(reportsQuery.data?.totals.totalBudget ?? 0)} / ${formatMmk(reportsQuery.data?.totals.totalActual ?? 0)}`}
          />
        </section>

        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t("requests.titleLabel")}</th>
                <th className="px-3 py-2 font-medium">{t("requests.budgetAmount")}</th>
                <th className="px-3 py-2 font-medium">{t("requests.amount")}</th>
                <th className="px-3 py-2 font-medium">{t("requests.variance")}</th>
                <th className="px-3 py-2 font-medium">{t("reports.closedAt")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t">
                  <td className="px-3 py-2">{item.title}</td>
                  <td className="px-3 py-2">{formatMmk(item.budgetAmount)}</td>
                  <td className="px-3 py-2">{formatMmk(item.amount)}</td>
                  <td className="px-3 py-2">
                    {formatMmk(item.varianceAmount)} ·{" "}
                    {item.withinBudget
                      ? t("requests.withinBudget")
                      : t("requests.overBudget")}
                  </td>
                  <td className="px-3 py-2">
                    {item.closedAt ? formatYangon(item.closedAt) : "—"}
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
