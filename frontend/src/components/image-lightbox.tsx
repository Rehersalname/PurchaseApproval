import { Dialog } from "@base-ui/react/dialog"
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react"
import { useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type LightboxImage = {
  src: string
  alt: string
}

export function ImageLightbox({
  src,
  alt,
  images,
  startIndex = 0,
  className,
  triggerClassName,
  children,
}: {
  src?: string
  alt?: string
  images?: LightboxImage[]
  startIndex?: number
  className?: string
  triggerClassName?: string
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const gallery = images ?? (src ? [{ src, alt: alt ?? "" }] : [])
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(startIndex)

  if (gallery.length === 0) {
    return children ?? null
  }

  const thumbnail = gallery[startIndex] ?? gallery[0]
  const current = gallery[index] ?? thumbnail
  const showNav = gallery.length > 1

  function go(delta: number) {
    setIndex((currentIndex) => {
      const next = currentIndex + delta
      if (next < 0) {
        return gallery.length - 1
      }
      if (next >= gallery.length) {
        return 0
      }
      return next
    })
  }

  return (
    <>
      <button
        type="button"
        className={cn("cursor-zoom-in p-0", triggerClassName)}
        onClick={() => {
          setIndex(startIndex)
          setOpen(true)
        }}
      >
        {children ?? (
          <img src={thumbnail.src} alt={thumbnail.alt} className={className} />
        )}
        <span className="sr-only">{t("common.enlargePhoto")}</span>
      </button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/80" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 outline-none">
            <Dialog.Title className="sr-only">{t("common.enlargePhoto")}</Dialog.Title>
            <img
              src={current.src}
              alt={current.alt}
              className="max-h-[85vh] max-w-[90vw] object-contain"
            />
            <Dialog.Close
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute -top-12 right-0 min-h-10 min-w-10 text-white hover:bg-white/10 hover:text-white"
                />
              }
            >
              <XIcon />
              <span className="sr-only">{t("common.close")}</span>
            </Dialog.Close>
            {showNav ? (
              <div className="mt-3 flex items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="min-h-10 min-w-10 text-white hover:bg-white/10 hover:text-white"
                  onClick={() => go(-1)}
                >
                  <ChevronLeftIcon />
                  <span className="sr-only">{t("common.previousPhoto")}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="min-h-10 min-w-10 text-white hover:bg-white/10 hover:text-white"
                  onClick={() => go(1)}
                >
                  <ChevronRightIcon />
                  <span className="sr-only">{t("common.nextPhoto")}</span>
                </Button>
              </div>
            ) : null}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
