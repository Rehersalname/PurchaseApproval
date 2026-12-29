import type {
  ReportSnapshotOm,
  ReportSnapshotPurchasing,
  ReportSnapshotReview,
} from "@/types/api"

export function snapshotOmLabel(
  value: ReportSnapshotOm,
  t: (key: string) => string,
) {
  return t(`reports.om.${value}`)
}

export function snapshotReviewLabel(
  value: ReportSnapshotReview | null,
  t: (key: string) => string,
) {
  return value ? t(`reports.review.${value}`) : "—"
}

export function snapshotPurchasingLabel(
  value: ReportSnapshotPurchasing | null,
  t: (key: string) => string,
) {
  return value ? t(`reports.purchasingCell.${value}`) : "—"
}
