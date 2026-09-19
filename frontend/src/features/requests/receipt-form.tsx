import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PhotoFilesField, useCompressedPhotos } from "@/features/requests/photo-files-field"
import { receiptSchema, type ReceiptInput, type ReceiptValues } from "@/features/requests/schemas"

const MAX_RECEIPTS = 5

export function ReceiptForm({
  onSubmit,
  isPending,
  errorMessage,
}: {
  onSubmit: (formData: FormData) => Promise<void> | void
  isPending: boolean
  errorMessage?: string | null
}) {
  const { t } = useTranslation()
  const photos = useCompressedPhotos(t("requests.receiptTooLarge"))
  const form = useForm<ReceiptInput, unknown, ReceiptValues>({
    resolver: zodResolver(receiptSchema),
    defaultValues: { amount: 0 },
  })

  async function submit(values: ReceiptValues) {
    if (photos.files.length < 1 || photos.files.length > MAX_RECEIPTS) {
      photos.setFileError(t("requests.receiptCount"))
      return
    }
    const formData = new FormData()
    formData.set("amount", String(values.amount))
    for (const file of photos.files) {
      formData.append("receipt", file)
    }
    await onSubmit(formData)
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        void form.handleSubmit(submit)(event)
      }}
    >
      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">{t("requests.amount")}</Label>
        <Input
          id="amount"
          type="number"
          min={0}
          step="0.01"
          className="min-h-10"
          aria-invalid={Boolean(form.formState.errors.amount)}
          {...form.register("amount")}
        />
        {form.formState.errors.amount ? (
          <p role="alert" className="text-sm text-destructive">
            {form.formState.errors.amount.message}
          </p>
        ) : null}
      </div>

      <PhotoFilesField
        inputId="receipt"
        label={t("requests.receiptPhoto")}
        hint={t("requests.receiptCount")}
        previewAlt={t("requests.receiptPreview")}
        compressing={photos.compressing}
        fileError={photos.fileError}
        previewUrls={photos.previewUrls}
        onPick={(list) => {
          void photos.handleFileChange(list)
        }}
      />

      <Button
        type="submit"
        className="min-h-10"
        disabled={isPending || photos.compressing}
      >
        {t("requests.logReceipt")}
      </Button>
    </form>
  )
}
