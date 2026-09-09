import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ModeToggle } from "@/components/mode-toggle"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { queryKeys } from "@/features/queues/query-keys"
import { api, ApiError } from "@/lib/api-client"
import type { FinancialAccount, FinancialAccountListResponse } from "@/types/api"

export function SettingsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [cash, setCash] = useState("")
  const [equivalents, setEquivalents] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const accountsQuery = useQuery({
    queryKey: queryKeys.finance.accounts,
    queryFn: async () => {
      const data = await api.get<FinancialAccountListResponse>("/api/v1/finance/accounts")
      const cashAccount = data.items.find((item) => item.kind === "CASH" && item.isDefaultCash)
      const cashEqAccount = data.items.find((item) => item.kind === "CASH_EQUIVALENT")
      setCash(String(cashAccount?.openingBalance ?? 0))
      setEquivalents(String(cashEqAccount?.openingBalance ?? 0))
      return data
    },
  })

  const cashAccount = accountsQuery.data?.items.find(
    (item) => item.kind === "CASH" && item.isDefaultCash,
  )
  const cashEqAccount = accountsQuery.data?.items.find((item) => item.kind === "CASH_EQUIVALENT")

  const saveMutation = useMutation({
    mutationFn: async () => {
      const patches: Array<Promise<unknown>> = []
      if (cashAccount) {
        patches.push(
          api.patch<{ financialAccount: FinancialAccount }, { openingBalance: number }>(
            `/api/v1/finance/accounts/${cashAccount.id}`,
            { openingBalance: Number(cash) },
          ),
        )
      }
      if (cashEqAccount) {
        patches.push(
          api.patch<{ financialAccount: FinancialAccount }, { openingBalance: number }>(
            `/api/v1/finance/accounts/${cashEqAccount.id}`,
            { openingBalance: Number(equivalents) },
          ),
        )
      }
      await Promise.all(patches)
    },
    onSuccess: async () => {
      setMessage(t("settings.saved"))
      setError(null)
      await queryClient.invalidateQueries({ queryKey: queryKeys.finance.all })
    },
    onError: (err: unknown) => {
      setMessage(null)
      setError(err instanceof ApiError ? err.message : t("settings.saveFailed"))
    },
  })

  const canSave = Boolean(cashAccount || cashEqAccount)

  return (
    <div className="space-y-6">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />

      <Card>
        <CardHeader>
          <CardTitle>{t("theme.label")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ModeToggle />
        </CardContent>
      </Card>

      <QueryStatus
        isPending={accountsQuery.isPending}
        isError={accountsQuery.isError}
        isFetching={accountsQuery.isFetching}
        errorMessage={accountsQuery.error?.message}
        isEmpty={false}
        pendingLabel={t("common.loading")}
        onRetry={() => {
          void accountsQuery.refetch()
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>{t("settings.openingBalances")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid max-w-md gap-4"
              onSubmit={(event) => {
                event.preventDefault()
                saveMutation.mutate()
              }}
            >
              {message ? <p className="text-sm">{message}</p> : null}
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <div className="flex flex-col gap-2">
                <Label htmlFor="cash">{t("settings.cash")}</Label>
                <Input
                  id="cash"
                  type="number"
                  min={0}
                  step="0.01"
                  className="min-h-10"
                  value={cash}
                  onChange={(event) => setCash(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="cash-equivalents">{t("settings.cashEquivalents")}</Label>
                <Input
                  id="cash-equivalents"
                  type="number"
                  min={0}
                  step="0.01"
                  className="min-h-10"
                  value={equivalents}
                  onChange={(event) => setEquivalents(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                className="min-h-10"
                disabled={saveMutation.isPending || !canSave}
              >
                {t("common.save")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </QueryStatus>
    </div>
  )
}
