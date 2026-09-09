import type { ReactNode } from "react"
import { QueueCard } from "@/features/queues/queue-card"
import type { PurchaseRequest } from "@/types/api"

export type QueueListProps = {
  items: PurchaseRequest[]
  renderActions?: (item: PurchaseRequest) => ReactNode
}

export function QueueList({ items, renderActions }: QueueListProps) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <QueueCard item={item} actions={renderActions?.(item)} />
        </li>
      ))}
    </ul>
  )
}
