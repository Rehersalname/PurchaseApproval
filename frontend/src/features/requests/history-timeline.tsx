import { useTranslation } from "react-i18next"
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
          return (
            <li key={event.id} className="space-y-1">
              <p className="text-sm font-medium">
                {actionLabel === actionKey ? event.event : actionLabel}
              </p>
              <p className="text-sm text-muted-foreground">
                {formatYangon(event.createdAt)}
              </p>
              <p className="text-sm text-muted-foreground">
                {event.actorName} ·{" "}
                {event.actorRole === "SYSTEM"
                  ? t("role.SYSTEM")
                  : t(`role.${event.actorRole}`)}
              </p>
              {event.note ? (
                <p className="text-sm">{event.note}</p>
              ) : null}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
