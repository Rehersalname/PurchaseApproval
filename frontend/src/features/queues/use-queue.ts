import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { queryKeys } from "@/features/queues/query-keys"
import { api, buildQuery } from "@/lib/api-client"
import { PAGE_LIMIT } from "@/lib/pagination"
import type {
  PurchaseRequestListFilters,
  PurchaseRequestListResponse,
  PurchaseRequestResponse,
  QueueName,
} from "@/types/api"

const QUEUE_STATUS: Record<QueueName, PurchaseRequestListFilters["status"]> = {
  boss: "PENDING_BOSS",
  finance: "PENDING_FINANCE",
  purchasing: "APPROVED_READY",
  operations: "SUBMITTED",
}

export function useQueue(name: QueueName) {
  const status = QUEUE_STATUS[name]
  const query = useInfiniteQuery({
    queryKey: queryKeys.queues.byName(name),
    queryFn: ({ pageParam }) =>
      api.get<PurchaseRequestListResponse>(
        `/api/v1/purchase-requests${buildQuery({
          status,
          limit: PAGE_LIMIT,
          cursor: pageParam,
        })}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
  }
}

export function usePurchaseRequests(
  filters: PurchaseRequestListFilters = {},
  options: { enabled?: boolean } = {},
) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.purchaseRequests.list(filters),
    queryFn: ({ pageParam }) =>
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
          limit: PAGE_LIMIT,
          cursor: pageParam,
        })}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: options.enabled ?? true,
  })
  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    actionableCount: query.data?.pages[0]?.actionableCount ?? 0,
  }
}

export function usePurchaseRequest(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.purchaseRequests.detail(id ?? ""),
    queryFn: () =>
      api.get<PurchaseRequestResponse>(`/api/v1/purchase-requests/${id}`),
    enabled: Boolean(id),
  })
}
