import { useTranslation } from "react-i18next"
import { UserAvatar } from "@/components/user-avatar"
import { VarianceLabel } from "@/components/variance-label"
import { formatYangon } from "@/lib/datetime"
import type { PurchaseRequestEvent } from "@/types/api"

export function HistoryTimeline({ events }: { events: PurchaseRequestEvent[] }) {
  const { t } = useTranslation()

  return (
    <section className="space-y-4">
      <h2 className="font-heading text-lg font-medium">{t("requests.history")}</h2>
      <ol className="relative space-y-4 border-l border-border pl-4">
        {events.map((event) => {
          const actionKey = `events.${event.event}`
          const actionLabel = t(actionKey)
          const roleLabel =
            event.actorRole === "SYSTEM"
              ? t("role.SYSTEM")
              : t(`role.${event.actorRole}`)
          const isVariance =
            event.event === "VARIANCE_WITHIN" || event.event === "VARIANCE_OVER"
          return (
            <li key={event.id} className="flex gap-3">
              <UserAvatar
                avatarUrl={event.actorAvatarUrl}
                name={event.actorName}
                size="sm"
              />
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  {isVariance ? (
                    <VarianceLabel withinBudget={event.event === "VARIANCE_WITHIN"} />
                  ) : actionLabel === actionKey ? (
                    event.event
                  ) : (
                    actionLabel
                  )}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatYangon(event.createdAt)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {event.actorName} · {roleLabel}
                </p>
                {event.note ? (
                  <p className="text-sm">{event.note}</p>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
