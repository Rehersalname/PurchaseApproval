# Approval queues and React Query loading states

Implement React Query to handle loading states for the approval queues.

Workflow (for UI copy and status filters only — the server owns transitions):

1. Buyer submits / resubmits → `PENDING_MANAGER`
2. Finance Manager (`MANAGER`) review → reject back to `SUBMITTED`, or `PENDING_BOSS`
3. Boss review → reject back to `SUBMITTED`, or `APPROVED_READY`
4. Buyer logs purchase + **receipt photo** (multipart, auto-compress)
5. System variance: within budget → `CLOSED`; over budget → `MANUAL_REVIEW` then the **same** Finance Manager closes → `CLOSED`

## Hooks

One hook, parameterized — do not copy-paste `useQuery` four times with different strings.

`src/features/queues/use-queue.ts`:

```ts
export function useQueue(name: QueueName) {
  return useQuery({
    queryKey: queryKeys.queues.byName(name),
    queryFn: () => api.get<PurchaseRequestListResponse>(`/api/v1/queues/${name}`),
  })
}
```

Pages call `useQueue("manager" | "boss" | "buyer" | "finance")` and pass the result into presentational UI.

Mutations live in small hooks next to the page (`useManagerReview`, `useLogReceipt`, …). `onSuccess` invalidates `queryKeys.queues.all`.

## Required loading UI

Every queue page uses the same `QueryStatus` wrapper. Check **`isPending` first**, then **`isError`**, then render `data` (TanStack Query v5; this narrows `data` in TypeScript). Do not use `isLoading` as the primary gate.

| State | When | UI |
| --- | --- | --- |
| Pending | `isPending` | Accessible skeleton list (`role="status"`, text "Loading queue") — not a blank page |
| Error | `isError` | Message from `error.message` + Retry button calling `refetch()` |
| Empty | success and `items.length === 0` | "No items in this queue." |
| Success | `items.length > 0` | `QueueList` of `QueueCard` |
| Refetch | `isFetching && !isPending` | Subtle inline "Updating…" next to the heading; do not replace the list |

`QueryStatus` is presentational: props `isPending`, `isError`, `isFetching`, `errorMessage`, `isEmpty`, `onRetry`, `children`. It does not call React Query.

## Presentational pieces

`QueueCard` props: `item: PurchaseRequest`. Shows title, requester, estimated budget, actual cost (if any), `StatusBadge`, **created / updated / closed** via `formatYangon` from `src/lib/datetime.ts` (`Asia/Yangon`, date **and** time — never date-only, never USD). Format money as **Myanmar Kyat** (`MMK`) with `Intl.NumberFormat("en", { style: "currency", currency: "MMK" })`. No buttons inside the card unless the page passes `actions?: ReactNode`.

Queue-specific actions stay on the **page**, and only when this user is the **concerned actor** for that item’s status. Otherwise the card/detail is **read-only** (no Approve / Reject). Manager never gets a “skip to Ready to Buy” control — they only see Approve / Reject while the item is in their queue (`PENDING_MANAGER` / over-budget close). If a stale mutation still hits the API, show the 409 message and refetch.

- Manager / Boss: Approve / Reject (optional note → `ReviewDecisionBody`) **only** on items in that role’s current step. Do **not** add a Yes/No confirm on Approve, Reject, receipt, or close.
- Buyer: actual `amount` + **1–5** receipt photos (not a URL). Compress each file with `src/lib/compress-receipt.ts` (`browser-image-compression`: `maxSizeMB: 1`, `maxWidthOrHeight: 1920`, `useWebWorker: true`, prefer JPEG). Preview each compressed file. If compress fails, upload that original only if ≤ 5 MB. File input: `accept="image/*"` `multiple` `capture="environment"`. Submit `FormData` via `api.postForm` to `POST /api/v1/purchase-requests/:id/receipt` (`receipt` appended 1–5 times). Do not collect `receiptUrl` from the Buyer. Show this form only in `APPROVED_READY` for the owning Buyer.
- Finance Manager (`MANAGER`) on the finance queue: close over-budget items with optional note → `FinanceCloseBody`

Disable action buttons while the mutation `isPending`. On mutation error, show the API message on the card/page, not a `window.alert` or `window.confirm`.

**Export CSV:** any authenticated user. Trigger download of `GET /api/v1/purchase-requests/export` (current filters) with `Authorization`. Do not parse the body as JSON (`api.getBlob` / text). UTF-8 BOM. Same for reports: `GET /api/v1/finance/reports/export`.

## Pages

Each `*-queue-page.tsx` is a container:

```tsx
const { isPending, isError, isFetching, data, error, refetch } = useQueue("manager")

return (
  <>
    <h1>Manager queue</h1>
    <QueryStatus
      isPending={isPending}
      isError={isError}
      isFetching={isFetching}
      errorMessage={error?.message}
      isEmpty={(data?.items.length ?? 0) === 0}
      onRetry={() => { void refetch() }}
    >
      <QueueList items={data.items} />
    </QueryStatus>
  </>
)
```

Only render `data.items` after pending and error checks (or optional-chain inside `QueryStatus` children that run only on success).

## Role gating

Header shows queue links for `user.role`. **`MANAGER` (Finance Manager) gets two links:** first-line queue and over-budget finance queue. Direct URL visits by the wrong role hit `RoleRoute` → `/`. Buyers use `/queues/buyer`; they do not get manager/finance queues.
