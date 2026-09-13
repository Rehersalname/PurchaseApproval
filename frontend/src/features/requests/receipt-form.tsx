import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { ImageLightbox } from "@/components/image-lightbox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { receiptSchema, type ReceiptInput, type ReceiptValues } from "@/features/requests/schemas"
import { compressReceipt } from "@/lib/compress-receipt"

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
  const [files, setFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [compressing, setCompressing] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const form = useForm<ReceiptInput, unknown, ReceiptValues>({
    resolver: zodResolver(receiptSchema),
    defaultValues: { amount: 0 },
  })

  useEffect(() => {
    return () => {
      for (const url of previewUrls) {
        URL.revokeObjectURL(url)
      }
    }
  }, [previewUrls])

  async function handleFileChange(selected: FileList | null) {
    setFileError(null)
    for (const url of previewUrls) {
      URL.revokeObjectURL(url)
    }
    setPreviewUrls([])
    setFiles([])
    if (!selected || selected.length === 0) {
      return
    }
    if (selected.length > MAX_RECEIPTS) {
      setFileError(t("requests.receiptCount"))
      return
    }

    setCompressing(true)
    try {
      const compressed: File[] = []
      for (const file of Array.from(selected)) {
        compressed.push(await compressReceipt(file))
      }
      setFiles(compressed)
      setPreviewUrls(compressed.map((file) => URL.createObjectURL(file)))
    } catch (error) {
      setFiles([])
      setFileError(
        error instanceof Error ? error.message : t("requests.receiptRequired"),
      )
    } finally {
      setCompressing(false)
    }
  }

  async function submit(values: ReceiptValues) {
    if (files.length < 1 || files.length > MAX_RECEIPTS) {
      setFileError(t("requests.receiptCount"))
      return
    }
    const formData = new FormData()
    formData.set("amount", String(values.amount))
    for (const file of files) {
      formData.append("receipt", file)
    }
    await onSubmit(formData)
  }

  const previewImages = previewUrls.map((src, index) => ({
    src,
    alt: `${t("requests.receiptPreview")} ${index + 1}`,
  }))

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
          multiple
          capture="environment"
          className="min-h-10"
          onChange={(event) => {
            void handleFileChange(event.target.files)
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
        {previewImages.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {previewImages.map((image, index) => (
              <ImageLightbox
                key={image.src}
                images={previewImages}
                startIndex={index}
                className="max-h-24 max-w-24 rounded-lg border object-contain"
              />
            ))}
          </div>
        ) : null}
      </div>

      <Button type="submit" className="min-h-10" disabled={isPending || compressing}>
        {t("requests.logReceipt")}
      </Button>
    </form>
  )
}
