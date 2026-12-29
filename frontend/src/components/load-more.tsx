import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"

export function LoadMore({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
}) {
  const { t } = useTranslation()
  if (!hasNextPage) {
    return null
  }
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-10"
      disabled={isFetchingNextPage}
      onClick={onLoadMore}
    >
      {isFetchingNextPage ? t("common.loading") : t("common.loadMore")}
    </Button>
  )
}
