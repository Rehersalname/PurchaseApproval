import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  manualCloseSchema,
  purchaseRequestSchema,
  reviewSchema,
  type ManualCloseValues,
  type PurchaseRequestInput,
  type PurchaseRequestValues,
  type ReviewValues,
} from "@/features/requests/schemas"
import type { PurchaseRequest } from "@/types/api"

type PurchaseForm = UseFormReturn<
  PurchaseRequestInput,
  unknown,
  PurchaseRequestValues
>

export function BuyerEditPanel({
  request,
  onSave,
  onSubmitRequest,
  isPending,
  errorMessage,
}: {
  request: PurchaseRequest
  onSave: (values: PurchaseRequestValues) => Promise<void> | void
  onSubmitRequest: (values: PurchaseRequestValues) => Promise<void> | void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const form = useForm<PurchaseRequestInput, unknown, PurchaseRequestValues>({
    resolver: zodResolver(purchaseRequestSchema),
    defaultValues: {
      title: request.title,
      description: request.description ?? "",
      budgetAmount: request.budgetAmount,
      currency: "MMK",
    },
  })

  return (
    <form noValidate className="space-y-4">
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      <RequestFields form={form} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-10"
          disabled={isPending}
          onClick={() => {
            void form.handleSubmit((values) => onSave(values))()
          }}
        >
          {t("requests.saveDraft")}
        </Button>
        <Button
          type="button"
          className="min-h-10"
          disabled={isPending}
          onClick={() => {
            void form.handleSubmit((values) => onSubmitRequest(values))()
          }}
        >
          {t("requests.submitRequest")}
        </Button>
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

export function ManualClosePanel({
  onClose,
  isPending,
  errorMessage,
}: {
  onClose: (note: string) => void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const form = useForm<ManualCloseValues>({
    resolver: zodResolver(manualCloseSchema),
    defaultValues: { note: "" },
  })

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        void form.handleSubmit((values) => onClose(values.note))(event)
      }}
    >
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="close-note">{t("requests.closeNote")}</Label>
        <Textarea id="close-note" {...form.register("note")} />
        {form.formState.errors.note ? (
          <p role="alert" className="text-sm text-destructive">
            {form.formState.errors.note.message}
          </p>
        ) : null}
      </div>
      <Button type="submit" className="min-h-10" disabled={isPending}>
        {t("requests.manualClose")}
      </Button>
    </form>
  )
}

function RequestFields({ form }: { form: PurchaseForm }) {
  const { t } = useTranslation()
  const { register, formState } = form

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
