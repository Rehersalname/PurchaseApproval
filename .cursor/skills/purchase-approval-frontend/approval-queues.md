# Lists, queues, and React Query loading states

Implement React Query to handle loading states for requests, reports, and optional role queue filters.

Workflow (for UI copy and status filters only — the server owns transitions):

1. Operation Manager submits / resubmits → `PENDING_BOSS`
2. Boss review → reject back to `SUBMITTED`, or `PENDING_FINANCE`
3. Finance review → reject back to `SUBMITTED`, or `APPROVED_READY`
4. Purchasing logs purchase + **1–5 receipt photos** (multipart, auto-compress), **or refuses** with a required note → `SUBMITTED`
5. System variance: within budget → `CLOSED`; over budget → stay `VARIANCE_REVIEW` (keep amount/receipts); Boss and Finance Manager each Acknowledge → `CLOSED`

## Hooks

One hook, parameterized — do not copy-paste `useQuery` four times with different strings.

`src/features/queues/use-queue.ts`:

```ts
const QUEUE_STATUS = {
  boss: "PENDING_BOSS",
  finance: "PENDING_FINANCE",
  purchasing: "APPROVED_READY",
  operations: "SUBMITTED",
} as const

export function useQueue(name: QueueName) {
  const status = QUEUE_STATUS[name]
  return useInfiniteQuery({
    queryKey: queryKeys.queues.byName(name),
    queryFn: ({ pageParam }) =>
      api.get<PurchaseRequestListResponse>(
        `/api/v1/purchase-requests${buildQuery({ status, limit: PAGE_LIMIT, cursor: pageParam })}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })
}
```

`QueueName` is `"boss" | "finance" | "purchasing" | "operations"`. There is **no** `manager` or `manual` queue. Shipped UI filters via list `status`, not `/queues/:name` pages.

Mutations live next to the page. `onSuccess` invalidates `queryKeys.purchaseRequests.all`, `queryKeys.queues.all`, and notifications as needed.

## Required loading UI

Every list/report page uses the same `QueryStatus` wrapper. Check **`isPending` first**, then **`isError`**, then render `data` (TanStack Query v5). Do not use `isLoading` as the primary gate.

| State | When | UI |
| --- | --- | --- |
| Pending | `isPending` | Accessible skeleton (`role="status"`) — not a blank page |
| Error | `isError` | Message from `error.message` + Retry button calling `refetch()` |
| Empty | success and no items | Real empty copy |
| Success | items present | Table / list / cards |
| Refetch | `isFetching && !isPending` | Subtle “Updating…”; do not replace the list |

`QueryStatus` is presentational: props `isPending`, `isError`, `isFetching`, `errorMessage`, `isEmpty`, `onRetry`, `children`. It does not call React Query.

## Presentational pieces

`QueueCard` / request row props: `item: PurchaseRequest`. Shows title, outlet, budget, amount (if any), `StatusBadge` (`displayStatus`), **created / updated / closed** via `formatYangon` (`Asia/Yangon`, date **and** time). Format money as **Myanmar Kyat** (`MMK`) with `Intl.NumberFormat("en", { style: "currency", currency: "MMK" })`. Requests table has **no Submitter column**.

Actions stay on the **detail page**, and only when this user is the **concerned actor** for that status. Otherwise read-only (no Approve / Reject / receipt / refuse).

- Boss / Finance: Approve / Reject (optional note) **only** in `PENDING_BOSS` / `PENDING_FINANCE`. No Yes/No confirm.
- Purchasing in `APPROVED_READY`: amount + **1–5** receipt photos via compress + `api.postForm` (`receipt` field), **or** refuse with required note. No typed URL.
- Operation Manager on **Needs revise**: edit title/outlet/budget, optional proposal photos (`photo` field 1–5), **Save** (patch), **Submit**, **Withdraw**. `/requests/new` is **Submit** only (create → photos → submit; no Save draft).

Disable action buttons while the mutation `isPending`. On mutation error, show the API message — not `window.alert` / `window.confirm`.

**Export CSV:** any authenticated user. `GET /api/v1/purchase-requests/export` and `GET /api/v1/reports/export` via `api.getBlob`. UTF-8 BOM.

## Role gating

Header does **not** show `/queues/:name` links. Role queues are API filters; the product surfaces are Requests, detail, and Reports. Wrong-role visits to `/requests/new` or `/users` hit `RoleRoute` → `/`.
