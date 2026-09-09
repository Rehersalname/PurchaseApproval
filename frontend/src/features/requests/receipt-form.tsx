import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { receiptSchema, type ReceiptInput, type ReceiptValues } from "@/features/requests/schemas"
import { compressReceipt } from "@/lib/compress-receipt"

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
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const form = useForm<ReceiptInput, unknown, ReceiptValues>({
    resolver: zodResolver(receiptSchema),
    defaultValues: { amount: 0 },
  })

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  async function handleFileChange(next: File | undefined) {
    setFileError(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
    if (!next) {
      setFile(null)
      return
    }

    setCompressing(true)
    try {
      const compressed = await compressReceipt(next)
      setFile(compressed)
      setPreviewUrl(URL.createObjectURL(compressed))
    } catch (error) {
      setFile(null)
      setFileError(
        error instanceof Error ? error.message : t("requests.receiptRequired"),
      )
    } finally {
      setCompressing(false)
    }
  }

  async function submit(values: ReceiptValues) {
    if (!file) {
      setFileError(t("requests.receiptRequired"))
      return
    }
    const formData = new FormData()
    formData.set("amount", String(values.amount))
    formData.set("receipt", file)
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

      <div className="flex flex-col gap-2">
        <Label htmlFor="receipt">{t("requests.receiptPhoto")}</Label>
        <Input
          id="receipt"
          type="file"
          accept="image/*"
          capture="environment"
          className="min-h-10"
          onChange={(event) => {
            void handleFileChange(event.target.files?.[0])
          }}
        />
        {compressing ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("requests.compressing")}
          </p>
        ) : null}
        {fileError ? (
          <p role="alert" className="text-sm text-destructive">
            {fileError}
          </p>
        ) : null}
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={t("requests.receiptPreview")}
            className="max-h-48 rounded-lg border object-contain"
          />
        ) : null}
      </div>

      <Button type="submit" className="min-h-10" disabled={isPending || compressing}>
        {t("requests.logReceipt")}
      </Button>
    </form>
  )
}
