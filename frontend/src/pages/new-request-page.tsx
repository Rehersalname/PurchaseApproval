import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { useNavigate } from "react-router"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { queryKeys } from "@/features/queues/query-keys"
import { NewRequestFields } from "@/features/requests/action-panels"
import {
  PhotoFilesField,
  proposalPhotosFormData,
  useCompressedPhotos,
} from "@/features/requests/photo-files-field"
import {
  purchaseRequestSchema,
  type PurchaseRequestInput,
  type PurchaseRequestValues,
} from "@/features/requests/schemas"
import { api, ApiError } from "@/lib/api-client"
import type {
  CreatePurchaseRequestBody,
  PurchaseRequestResponse,
} from "@/types/api"

export function NewRequestPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const photos = useCompressedPhotos(t("requests.proposalTooLarge"))
  const form = useForm<PurchaseRequestInput, unknown, PurchaseRequestValues>({
    resolver: zodResolver(purchaseRequestSchema),
    defaultValues: {
      title: "",
      description: "",
      budgetAmount: 0,
      currency: "MMK" as const,
      outletId: "",
    },
  })

  const createMutation = useMutation({
    mutationFn: async ({
      values,
      submit,
    }: {
      values: PurchaseRequestValues
      submit: boolean
    }) => {
      const created = await api.post<
        PurchaseRequestResponse,
        CreatePurchaseRequestBody
      >("/api/v1/purchase-requests", {
        title: values.title,
        description: values.description,
        budgetAmount: values.budgetAmount,
        currency: "MMK",
        outletId: values.outletId,
      })
      let current = created
      if (photos.files.length > 0) {
        current = await api.postForm<PurchaseRequestResponse>(
          `/api/v1/purchase-requests/${created.purchaseRequest.id}/proposal-photos`,
          proposalPhotosFormData(photos.files),
        )
      }
      if (submit) {
        return api.post<PurchaseRequestResponse, undefined>(
          `/api/v1/purchase-requests/${current.purchaseRequest.id}/submit`,
        )
      }
      return current
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.purchaseRequests.all })
      await queryClient.invalidateQueries({ queryKey: queryKeys.queues.all })
      await navigate(`/requests/${data.purchaseRequest.id}`)
    },
    onError: (error: unknown) => {
      setErrorMessage(
        error instanceof ApiError ? error.message : t("requests.createFailed"),
      )
    },
  })

  return (
    <div>
      <PageHeader
        title={t("requests.newTitle")}
        description={t("requests.newDescription")}
      />
      <Card className="max-w-xl">
        <CardContent className="pt-(--card-spacing)">
          <form noValidate className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <NewRequestFields form={form} />
            <PhotoFilesField
              inputId="proposal-photos"
              label={t("requests.proposalPhotos")}
              hint={t("requests.proposalPhotoHint")}
              previewAlt={t("requests.proposalPreview")}
              compressing={photos.compressing}
              fileError={photos.fileError}
              previewUrls={photos.previewUrls}
              onPick={(list) => {
                void photos.handleFileChange(list)
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-10"
                disabled={createMutation.isPending || photos.compressing}
                onClick={() => {
                  void form.handleSubmit((values) =>
                    createMutation.mutate({ values, submit: false }),
                  )()
                }}
              >
                {t("requests.saveDraft")}
              </Button>
              <Button
                type="button"
                className="min-h-10"
                disabled={createMutation.isPending || photos.compressing}
                onClick={() => {
                  void form.handleSubmit((values) =>
                    createMutation.mutate({ values, submit: true }),
                  )()
                }}
              >
                {t("requests.submitRequest")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
