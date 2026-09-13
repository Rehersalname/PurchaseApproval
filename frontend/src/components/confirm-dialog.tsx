import { AlertDialog } from "@base-ui/react/alert-dialog"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  pending = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  onConfirm: () => void
  pending?: boolean
}) {
  const { t } = useTranslation()

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-background p-4 shadow-lg outline-none">
          <AlertDialog.Title className="font-heading text-lg font-medium">
            {title}
          </AlertDialog.Title>
          {description ? (
            <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">
              {description}
            </AlertDialog.Description>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialog.Close
              render={<Button type="button" variant="outline" className="min-h-10" />}
              disabled={pending}
            >
              {t("common.no")}
            </AlertDialog.Close>
            <Button
              type="button"
              className="min-h-10"
              disabled={pending}
              onClick={() => {
                onConfirm()
                onOpenChange(false)
              }}
            >
              {t("common.yes")}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
