import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { api } from "@/lib/api-client"

export function ReceiptImage({ requestId }: { requestId: string }) {
  const { t } = useTranslation()
  const [src, setSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let objectUrl: string | undefined
    let cancelled = false

    async function load() {
      try {
        const blob = await api.getBlob(
          `/api/v1/purchase-requests/${requestId}/receipt-file`,
        )
        objectUrl = URL.createObjectURL(blob)
        if (!cancelled) {
          setSrc(objectUrl)
        } else {
          URL.revokeObjectURL(objectUrl)
        }
      } catch {
        if (!cancelled) {
          setError(t("requests.noReceipt"))
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [requestId, t])

  if (error) {
    return <p className="text-sm text-muted-foreground">{error}</p>
  }

  if (!src) {
    return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
  }

  return (
    <img
      src={src}
      alt={t("requests.receipt")}
      className="max-h-80 rounded-lg border object-contain"
    />
  )
}
