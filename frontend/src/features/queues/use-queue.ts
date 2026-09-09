import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/features/queues/query-keys"
import { api, buildQuery } from "@/lib/api-client"
import type {
  PurchaseRequestListFilters,
  PurchaseRequestListResponse,
  PurchaseRequestResponse,
  QueueName,
} from "@/types/api"

const QUEUE_STATUS: Record<QueueName, PurchaseRequestListFilters["status"]> = {
  manager: "PENDING_MANAGER",
  boss: "PENDING_BOSS",
  buyer: "APPROVED_READY",
  finance: "MANUAL_REVIEW",
}

export function useQueue(name: QueueName) {
  const status = QUEUE_STATUS[name]
  return useQuery({
    queryKey: queryKeys.queues.byName(name),
    queryFn: () =>
      api.get<PurchaseRequestListResponse>(
        `/api/v1/purchase-requests${buildQuery({ status })}`,
      ),
  })
}

export function usePurchaseRequests(filters: PurchaseRequestListFilters = {}) {
  return useQuery({
    queryKey: queryKeys.purchaseRequests.list(filters),
    queryFn: () =>
      api.get<PurchaseRequestListResponse>(
        `/api/v1/purchase-requests${buildQuery({
          status: filters.status,
          submitterId: filters.submitterId,
          createdFrom: filters.createdFrom,
          createdTo: filters.createdTo,
          updatedFrom: filters.updatedFrom,
          updatedTo: filters.updatedTo,
          closedFrom: filters.closedFrom,
          closedTo: filters.closedTo,
        })}`,
      ),
  })
}

export function usePurchaseRequest(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchaseRequests.detail(id ?? ""),
    queryFn: () =>
      api.get<PurchaseRequestResponse>(`/api/v1/purchase-requests/${id}`),
    enabled: Boolean(id),
  })
}
