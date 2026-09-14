import { BellIcon } from "lucide-react"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { LoadMore } from "@/components/load-more"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { queryKeys } from "@/features/queues/query-keys"
import { useAuth } from "@/features/auth/use-auth"
import { api, buildQuery } from "@/lib/api-client"
import { formatYangon } from "@/lib/datetime"
import { PAGE_LIMIT } from "@/lib/pagination"
import { cn } from "@/lib/utils"
import type { NotificationListResponse } from "@/types/api"

export function NotificationBell() {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const notificationsQuery = useInfiniteQuery({
    queryKey: queryKeys.notifications.all,
    queryFn: ({ pageParam }) =>
      api.get<NotificationListResponse>(
        `/api/v1/notifications${buildQuery({ limit: PAGE_LIMIT, cursor: pageParam })}`,
      ),
    enabled: isAuthenticated,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })

  const markRead = useMutation({
    mutationFn: (id: string) =>
      api.post<void, undefined>(`/api/v1/notifications/${id}/read`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
    },
  })

  if (!isAuthenticated) {
    return null
  }

  const items = notificationsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const badgeCount =
    notificationsQuery.data?.pages[0]?.needsActionCount ??
    items.filter((item) => item.needsAction).length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className="relative min-h-10 min-w-10"
            nativeButton={false}
          />
        }
      >
        <BellIcon className="size-4" />
        <span className="sr-only">{t("notifications.title")}</span>
        {badgeCount > 0 ? (
          <span className="absolute -top-1 -right-1 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">
            {badgeCount}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("notifications.title")}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">
            {t("query.emptyNotifications")}
          </p>
        ) : (
          <>
            {items.map((item, index) => (
              <div key={item.id}>
                {index > 0 ? <DropdownMenuSeparator /> : null}
                <div
                  className={cn(
                    "px-1.5 py-2",
                    item.needsAction
                      ? "rounded-md bg-muted/50"
                      : "text-muted-foreground",
                  )}
                >
                  <p
                    className={cn(
                      "text-sm font-medium",
                      !item.needsAction && "text-muted-foreground",
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">{item.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatYangon(item.createdAt)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.purchaseRequestId ? (
                      <DropdownMenuItem
                        render={
                          <Link to={`/requests/${item.purchaseRequestId}`} />
                        }
                      >
                        {t("notifications.openRequest")}
                      </DropdownMenuItem>
                    ) : null}
                    {item.needsAction && !item.readAt ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-10"
                        onClick={() => markRead.mutate(item.id)}
                      >
                        {t("notifications.markRead")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
            <LoadMore
              hasNextPage={Boolean(notificationsQuery.hasNextPage)}
              isFetchingNextPage={notificationsQuery.isFetchingNextPage}
              onLoadMore={() => {
                void notificationsQuery.fetchNextPage()
              }}
            />
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
