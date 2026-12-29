import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { ImageLightbox } from "@/components/image-lightbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { compressImageFile } from "@/lib/compress-image"

const MAX_PHOTOS = 5

export function useCompressedPhotos(tooLargeMessage: string) {
  const { t } = useTranslation()
  const [files, setFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [compressing, setCompressing] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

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
    if (selected.length > MAX_PHOTOS) {
      setFileError(t("requests.photoCount"))
      return
    }

    setCompressing(true)
    try {
      const compressed: File[] = []
      for (const file of Array.from(selected)) {
        compressed.push(
          await compressImageFile(
            file,
            { maxSizeMB: 1, maxWidthOrHeight: 1920 },
            tooLargeMessage,
          ),
        )
      }
      setFiles(compressed)
      setPreviewUrls(compressed.map((item) => URL.createObjectURL(item)))
    } catch (error) {
      setFiles([])
      setFileError(error instanceof Error ? error.message : tooLargeMessage)
    } finally {
      setCompressing(false)
    }
  }

  return {
    files,
    previewUrls,
    compressing,
    fileError,
    setFileError,
    handleFileChange,
  }
}

export function PhotoFilesField({
  inputId,
  label,
  hint,
  previewAlt,
  compressing,
  fileError,
  previewUrls,
  onPick,
}: {
  inputId: string
  label: string
  hint: string
  previewAlt: string
  compressing: boolean
  fileError: string | null
  previewUrls: string[]
  onPick: (files: FileList | null) => void
}) {
  const { t } = useTranslation()
  const previewImages = previewUrls.map((src, index) => ({
    src,
    alt: `${previewAlt} ${index + 1}`,
  }))

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        type="file"
        accept="image/*"
        multiple
        capture="environment"
        className="min-h-10"
        onChange={(event) => {
          onPick(event.target.files)
        }}
      />
      <p className="text-xs text-muted-foreground">{hint}</p>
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
  )
}

export function proposalPhotosFormData(files: File[]) {
  const formData = new FormData()
  for (const file of files) {
    formData.append("photo", file)
  }
  return formData
}
