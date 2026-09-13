import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"

export function VarianceLabel({
  withinBudget,
  className,
}: {
  withinBudget: boolean
  className?: string
}) {
  const { t } = useTranslation()

  return (
    <span
      className={cn(
        "font-medium",
        withinBudget
          ? "text-emerald-700 dark:text-emerald-400"
          : "text-amber-700 dark:text-amber-400",
        className,
      )}
    >
      {withinBudget ? t("requests.withinBudget") : t("requests.overBudget")}
    </span>
  )
}
