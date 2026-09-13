import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { ImageLightbox } from "@/components/image-lightbox"
import { api } from "@/lib/api-client"
import type { ReceiptPublic } from "@/types/api"

export function ReceiptImage({ receipts }: { receipts: ReceiptPublic[] }) {
  const { t } = useTranslation()
  const [images, setImages] = useState<{ src: string; alt: string }[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const objectUrls: string[] = []
    let cancelled = false

    async function load() {
      try {
        const loaded = await Promise.all(
          receipts.map(async (receipt, index) => {
            const blob = await api.getBlob(receipt.url)
            const src = URL.createObjectURL(blob)
            objectUrls.push(src)
            return {
              src,
              alt: `${t("requests.receipt")} ${index + 1}`,
            }
          }),
        )
        if (cancelled) {
          return
        }
        setImages(loaded)
      } catch {
        if (!cancelled) {
          setError(t("requests.noReceipt"))
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      for (const url of objectUrls) {
        URL.revokeObjectURL(url)
      }
    }
  }, [receipts, t])

  if (error) {
    return <p className="text-sm text-muted-foreground">{error}</p>
  }

  if (images.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {images.map((image, index) => (
        <ImageLightbox
          key={image.src}
          images={images}
          startIndex={index}
          className="max-h-40 rounded-lg border object-contain"
        />
      ))}
    </div>
  )
}
