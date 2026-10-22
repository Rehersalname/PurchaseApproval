import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { useParams } from "react-router"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/features/auth/use-auth"
import { queryKeys } from "@/features/queues/query-keys"
import { usePurchaseRequest } from "@/features/queues/use-queue"
import {
  OperationEditPanel,
  PurchasingRefusePanel,
  ReviewPanel,
  VarianceAcknowledgePanel,
} from "@/features/requests/action-panels"
import { isConcernedActor } from "@/features/requests/concerned-actor"
import { HistoryTimeline } from "@/features/requests/history-timeline"
import { ReceiptForm } from "@/features/requests/receipt-form"
import { RequestPhotos } from "@/features/requests/receipt-image"
import { proposalPhotosFormData } from "@/features/requests/photo-files-field"
import type { PurchaseRequestValues } from "@/features/requests/schemas"
import { api, ApiError } from "@/lib/api-client"
import { formatYangon } from "@/lib/datetime"
import { formatMmk } from "@/lib/money"
import type {
  PatchPurchaseRequestBody,
  PurchaseRequestResponse,
  RefusePurchaseBody,
  ReviewDecisionBody,
} from "@/types/api"

export function RequestDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)
  const detailQuery = usePurchaseRequest(id)

  async function invalidate() {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.purchaseRequests.detail(id ?? ""),
    })
    await queryClient.invalidateQueries({ queryKey: queryKeys.purchaseRequests.all })
    await queryClient.invalidateQueries({ queryKey: queryKeys.queues.all })
    await queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
    await queryClient.invalidateQueries({ queryKey: queryKeys.reports.all })
  }

  function handleMutationError(error: unknown, fallback: string) {
    setActionError(error instanceof ApiError ? error.message : fallback)
    if (error instanceof ApiError && error.code === "ILLEGAL_TRANSITION") {
      void detailQuery.refetch()
    }
  }

  const patchMutation = useMutation({
    mutationFn: (body: PatchPurchaseRequestBody) =>
      api.patch<PurchaseRequestResponse, PatchPurchaseRequestBody>(
        `/api/v1/purchase-requests/${id}`,
        body,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.createFailed")),
  })

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post<PurchaseRequestResponse, undefined>(
        `/api/v1/purchase-requests/${id}/submit`,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.submitFailed")),
  })

  const withdrawMutation = useMutation({
    mutationFn: () =>
      api.post<PurchaseRequestResponse, undefined>(
        `/api/v1/purchase-requests/${id}/withdraw`,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.withdrawFailed")),
  })

  const financeMutation = useMutation({
    mutationFn: (body: ReviewDecisionBody) =>
      api.post<PurchaseRequestResponse, ReviewDecisionBody>(
        `/api/v1/purchase-requests/${id}/finance-review`,
        body,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.reviewFailed")),
  })

  const bossMutation = useMutation({
    mutationFn: (body: ReviewDecisionBody) =>
      api.post<PurchaseRequestResponse, ReviewDecisionBody>(
        `/api/v1/purchase-requests/${id}/boss-review`,
        body,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.reviewFailed")),
  })

  const receiptMutation = useMutation({
    mutationFn: (formData: FormData) =>
      api.postForm<PurchaseRequestResponse>(
        `/api/v1/purchase-requests/${id}/receipt`,
        formData,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.receiptFailed")),
  })

  const refuseMutation = useMutation({
    mutationFn: (body: RefusePurchaseBody) =>
      api.post<PurchaseRequestResponse, RefusePurchaseBody>(
        `/api/v1/purchase-requests/${id}/refuse`,
        body,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.refuseFailed")),
  })

  const varianceAckMutation = useMutation({
    mutationFn: (body: RefusePurchaseBody) =>
      api.post<PurchaseRequestResponse, RefusePurchaseBody>(
        `/api/v1/purchase-requests/${id}/variance-acknowledge`,
        body,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.acknowledgeFailed")),
  })

  const proposalPhotosMutation = useMutation({
    mutationFn: (formData: FormData) =>
      api.postForm<PurchaseRequestResponse>(
        `/api/v1/purchase-requests/${id}/proposal-photos`,
        formData,
      ),
    onSuccess: async () => {
      setActionError(null)
      await invalidate()
    },
    onError: (error) => handleMutationError(error, t("requests.proposalFailed")),
  })

  const request = detailQuery.data?.purchaseRequest
  const concerned = request ? isConcernedActor(request, user) : false
  const actionPending =
    patchMutation.isPending ||
    submitMutation.isPending ||
    withdrawMutation.isPending ||
    financeMutation.isPending ||
    bossMutation.isPending ||
    receiptMutation.isPending ||
    refuseMutation.isPending ||
    varianceAckMutation.isPending ||
    proposalPhotosMutation.isPending

  async function saveThenSubmit(
    values: PurchaseRequestValues,
    files: File[],
  ): Promise<void> {
    await patchMutation.mutateAsync({
      title: values.title,
      description: values.description,
      budgetAmount: values.budgetAmount,
      currency: "MMK",
      outletId: values.outletId,
    })
    if (files.length > 0) {
      await proposalPhotosMutation.mutateAsync(proposalPhotosFormData(files))
    }
    void (await submitMutation.mutateAsync())
  }

  return (
    <div className="space-y-6">
      <QueryStatus
        isPending={detailQuery.isPending}
        isError={detailQuery.isError}
        isFetching={detailQuery.isFetching}
        errorMessage={detailQuery.error?.message}
        isEmpty={!request}
        pendingLabel={t("common.loading")}
        onRetry={() => {
          void detailQuery.refetch()
        }}
      >
        {request ? (
          <>
            <PageHeader
              title={request.title}
              description={t("requests.detailTitle")}
            />
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <CardTitle>{request.title}</CardTitle>
                <StatusBadge status={request.status} displayStatus={request.displayStatus} />
              </CardHeader>
              <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.number")}:{" "}
                  </span>
                  {request.requestNumber}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.submitter")}:{" "}
                  </span>
                  {request.submitterName}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.outlet")}:{" "}
                  </span>
                  {request.outletName}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.budgetAmount")}:{" "}
                  </span>
                  {formatMmk(request.budgetAmount)}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.amount")}:{" "}
                  </span>
                  {request.amount === null
                    ? t("common.none")
                    : formatMmk(request.amount)}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.currency")}:{" "}
                  </span>
                  {request.currency}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.created")}:{" "}
                  </span>
                  {formatYangon(request.createdAt)}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.updated")}:{" "}
                  </span>
                  {formatYangon(request.updatedAt)}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("requests.closed")}:{" "}
                  </span>
                  {request.closedAt
                    ? formatYangon(request.closedAt)
                    : t("common.none")}
                </p>
                {request.description ? (
                  <p className="sm:col-span-2">{request.description}</p>
                ) : null}
                {request.reviewerNote ? (
                  <p className="sm:col-span-2">
                    <span className="text-muted-foreground">
                      {t("requests.note")}:{" "}
                    </span>
                    {request.reviewerNote}
                  </p>
                ) : null}
              </CardContent>
            </Card>

            {request.proposalPhotos.length > 0 &&
            !(concerned && request.status === "SUBMITTED") ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t("requests.proposalPhotos")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <RequestPhotos
                    photos={request.proposalPhotos}
                    label={t("requests.proposalPhotos")}
                    emptyLabel={t("requests.noProposalPhotos")}
                  />
                </CardContent>
              </Card>
            ) : null}

            {request.receipts.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t("requests.receipt")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <RequestPhotos
                    photos={request.receipts}
                    label={t("requests.receipt")}
                    emptyLabel={t("requests.noReceipt")}
                  />
                </CardContent>
              </Card>
            ) : null}

            {concerned ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t("requests.actionPanel")}</CardTitle>
                </CardHeader>
                <CardContent>
                  {request.status === "SUBMITTED" ? (
                    <OperationEditPanel
                      request={request}
                      isPending={actionPending}
                      errorMessage={actionError}
                      onSave={async (values, files) => {
                        await patchMutation.mutateAsync({
                          title: values.title,
                          description: values.description,
                          budgetAmount: values.budgetAmount,
                          currency: "MMK",
                          outletId: values.outletId,
                        })
                        if (files.length > 0) {
                          await proposalPhotosMutation.mutateAsync(
                            proposalPhotosFormData(files),
                          )
                        }
                      }}
                      onSubmitRequest={(values, files) => saveThenSubmit(values, files)}
                      onWithdraw={async () => {
                        await withdrawMutation.mutateAsync()
                      }}
                    />
                  ) : null}
                  {request.status === "PENDING_BOSS" ? (
                    <ReviewPanel
                      isPending={actionPending}
                      errorMessage={actionError}
                      onApprove={(note) =>
                        bossMutation.mutate({ decision: "APPROVE", note })
                      }
                      onReject={(note) =>
                        bossMutation.mutate({ decision: "REJECT", note })
                      }
                    />
                  ) : null}
                  {request.status === "PENDING_FINANCE" ? (
                    <ReviewPanel
                      isPending={actionPending}
                      errorMessage={actionError}
                      onApprove={(note) =>
                        financeMutation.mutate({ decision: "APPROVE", note })
                      }
                      onReject={(note) =>
                        financeMutation.mutate({ decision: "REJECT", note })
                      }
                    />
                  ) : null}
                  {request.status === "APPROVED_READY" ? (
                    <div className="space-y-4">
                      <ReceiptForm
                        isPending={actionPending}
                        errorMessage={actionError}
                        onSubmit={async (formData) => {
                          await receiptMutation.mutateAsync(formData)
                        }}
                      />
                      <PurchasingRefusePanel
                        isPending={actionPending}
                        onRefuse={(note) => refuseMutation.mutate({ note })}
                      />
                    </div>
                  ) : null}
                  {request.status === "VARIANCE_REVIEW" &&
                  request.varianceResult === "OVER_BUDGET" ? (
                    <VarianceAcknowledgePanel
                      isPending={actionPending}
                      errorMessage={actionError}
                      onAcknowledge={(note) => varianceAckMutation.mutate({ note })}
                    />
                  ) : null}
                </CardContent>
              </Card>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("requests.readOnlyNotice")}
              </p>
            )}

            <HistoryTimeline events={request.events ?? []} />
          </>
        ) : null}
      </QueryStatus>
    </div>
  )
}
