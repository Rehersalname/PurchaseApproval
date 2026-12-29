import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { queryKeys } from "@/features/queues/query-keys"
import { PhotoFilesField, useCompressedPhotos } from "@/features/requests/photo-files-field"
import { RequestPhotos } from "@/features/requests/receipt-image"
import { api } from "@/lib/api-client"
import type { OutletListResponse, PurchaseRequest } from "@/types/api"
import {
  purchaseRequestSchema,
  reviewSchema,
  refuseSchema,
  varianceAcknowledgeSchema,
  type PurchaseRequestInput,
  type PurchaseRequestValues,
  type ReviewValues,
  type RefuseValues,
  type VarianceAcknowledgeValues,
} from "@/features/requests/schemas"

type PurchaseForm = UseFormReturn<
  PurchaseRequestInput,
  unknown,
  PurchaseRequestValues
>

export function OperationEditPanel({
  request,
  onSave,
  onSubmitRequest,
  onWithdraw,
  isPending,
  errorMessage,
}: {
  request: PurchaseRequest
  onSave: (values: PurchaseRequestValues, files: File[]) => Promise<void> | void
  onSubmitRequest: (values: PurchaseRequestValues, files: File[]) => Promise<void> | void
  onWithdraw?: () => Promise<void> | void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const photos = useCompressedPhotos(
    t("requests.proposalTooLarge"),
  )
  const form = useForm<PurchaseRequestInput, unknown, PurchaseRequestValues>({
    resolver: zodResolver(purchaseRequestSchema),
    defaultValues: {
      title: request.title,
      description: request.description ?? "",
      budgetAmount: request.budgetAmount,
      currency: "MMK",
      outletId: request.outletId,
    },
  })
  const canWithdraw =
    Boolean(onWithdraw) && request.displayStatus === "NEEDS_REVISE"

  return (
    <form noValidate className="space-y-4">
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      <RequestFields form={form} />
      {request.proposalPhotos.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("requests.proposalPhotos")}</p>
          <RequestPhotos
            photos={request.proposalPhotos}
            label={t("requests.proposalPhotos")}
            emptyLabel={t("requests.noProposalPhotos")}
          />
        </div>
      ) : null}
      <PhotoFilesField
        inputId="proposal-photos"
        label={
          request.proposalPhotos.length > 0
            ? t("requests.replaceProposalPhotos")
            : t("requests.proposalPhotos")
        }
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
          disabled={isPending || photos.compressing}
          onClick={() => {
            void form.handleSubmit((values) => onSave(values, photos.files))()
          }}
        >
          {t("requests.saveChanges")}
        </Button>
        <Button
          type="button"
          className="min-h-10"
          disabled={isPending || photos.compressing}
          onClick={() => {
            void form.handleSubmit((values) => onSubmitRequest(values, photos.files))()
          }}
        >
          {t("requests.submitRequest")}
        </Button>
        {canWithdraw ? (
          <Button
            type="button"
            variant="destructive"
            className="min-h-10"
            disabled={isPending || photos.compressing}
            onClick={() => {
              void onWithdraw?.()
            }}
          >
            {t("requests.withdraw")}
          </Button>
        ) : null}
      </div>
    </form>
  )
}

export function ReviewPanel({
  onApprove,
  onReject,
  isPending,
  errorMessage,
}: {
  onApprove: (note?: string) => void
  onReject: (note?: string) => void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const form = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { note: "" },
  })

  return (
    <form noValidate className="space-y-4">
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="note">{t("requests.note")}</Label>
        <Textarea id="note" {...form.register("note")} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="min-h-10"
          disabled={isPending}
          onClick={() => onApprove(form.getValues("note") || undefined)}
        >
          {t("requests.approve")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="min-h-10"
          disabled={isPending}
          onClick={() => onReject(form.getValues("note") || undefined)}
        >
          {t("requests.reject")}
        </Button>
      </div>
    </form>
  )
}

export function PurchasingRefusePanel({
  onRefuse,
  isPending,
  errorMessage,
}: {
  onRefuse: (note: string) => void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const form = useForm<RefuseValues>({
    resolver: zodResolver(refuseSchema),
    defaultValues: { note: "" },
  })

  return (
    <form
      noValidate
      className="space-y-4 border-t border-border pt-4"
      onSubmit={form.handleSubmit((values) => onRefuse(values.note))}
    >
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">{t("requests.refuseHint")}</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="refuse-note">{t("requests.refuseNote")}</Label>
        <Textarea id="refuse-note" {...form.register("note")} />
        {form.formState.errors.note ? (
          <p role="alert" className="text-sm text-destructive">
            {form.formState.errors.note.message}
          </p>
        ) : null}
      </div>
      <Button
        type="submit"
        variant="destructive"
        className="min-h-10"
        disabled={isPending}
      >
        {t("requests.refuse")}
      </Button>
    </form>
  )
}

export function VarianceAcknowledgePanel({
  onAcknowledge,
  isPending,
  errorMessage,
}: {
  onAcknowledge: (note: string) => void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const form = useForm<VarianceAcknowledgeValues>({
    resolver: zodResolver(varianceAcknowledgeSchema),
    defaultValues: { note: "" },
  })

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => onAcknowledge(values.note))}
    >
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">{t("requests.acknowledgeHint")}</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="variance-ack-note">{t("requests.acknowledgeNote")}</Label>
        <Textarea id="variance-ack-note" {...form.register("note")} />
        {form.formState.errors.note ? (
          <p role="alert" className="text-sm text-destructive">
            {form.formState.errors.note.message}
          </p>
        ) : null}
      </div>
      <Button type="submit" className="min-h-10" disabled={isPending}>
        {t("requests.acknowledge")}
      </Button>
    </form>
  )
}

function RequestFields({ form }: { form: PurchaseForm }) {
  const { t } = useTranslation()
  const { register, formState, watch } = form
  const outletId = watch("outletId")
  const outletsQuery = useQuery({
    queryKey: queryKeys.outlets.all,
    queryFn: () => api.get<OutletListResponse>("/api/v1/outlets"),
    staleTime: 0,
    refetchOnMount: "always",
  })
  const outlets = outletsQuery.data?.items ?? []

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">{t("requests.titleLabel")}</Label>
        <Input
          id="title"
          className="min-h-10"
          aria-invalid={Boolean(formState.errors.title)}
          {...register("title")}
        />
        {formState.errors.title ? (
          <p role="alert" className="text-sm text-destructive">
            {formState.errors.title.message}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="outletId">{t("requests.outlet")}</Label>
        <select
          id="outletId"
          className="min-h-10 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          aria-invalid={Boolean(formState.errors.outletId)}
          {...register("outletId")}
          value={outletId}
        >
          <option value="">{t("requests.chooseOutlet")}</option>
          {outletId && !outlets.some((outlet) => outlet.id === outletId) ? (
            <option value={outletId}>{outletId}</option>
          ) : null}
          {outlets.map((outlet) => (
            <option key={outlet.id} value={outlet.id}>
              {outlet.name}
            </option>
          ))}
        </select>
        {formState.errors.outletId ? (
          <p role="alert" className="text-sm text-destructive">
            {formState.errors.outletId.message}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">{t("requests.descriptionLabel")}</Label>
        <Textarea id="description" {...register("description")} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="budgetAmount">{t("requests.budgetAmount")}</Label>
        <Input
          id="budgetAmount"
          type="number"
          min={0}
          step="0.01"
          className="min-h-10"
          aria-invalid={Boolean(formState.errors.budgetAmount)}
          {...register("budgetAmount")}
        />
        {formState.errors.budgetAmount ? (
          <p role="alert" className="text-sm text-destructive">
            {formState.errors.budgetAmount.message}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="currency">{t("requests.currency")}</Label>
        <Input id="currency" className="min-h-10" readOnly {...register("currency")} />
        <p className="text-xs text-muted-foreground">{t("requests.mmk")}</p>
      </div>
    </>
  )
}

export function NewRequestFields({ form }: { form: PurchaseForm }) {
  return <RequestFields form={form} />
}
