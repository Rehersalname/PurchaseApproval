import { zodResolver } from "@hookform/resolvers/zod"
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { LoadMore } from "@/components/load-more"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/features/auth/use-auth"
import { registerSchema } from "@/features/auth/schemas"
import { queryKeys } from "@/features/queues/query-keys"
import { api, ApiError, buildQuery } from "@/lib/api-client"
import { PAGE_LIMIT } from "@/lib/pagination"
import { formatYangon } from "@/lib/datetime"
import type {
  CreateUserBody,
  PatchUserBody,
  ResetPasswordBody,
  Role,
  User,
  UserListResponse,
  UserResponse,
} from "@/types/api"

const ROLES: Role[] = [
  "OPERATION_MANAGER",
  "BOSS",
  "FINANCE_MANAGER",
  "PURCHASING",
  "ADMIN",
]

const createUserSchema = registerSchema.extend({
  role: z.enum([
    "OPERATION_MANAGER",
    "BOSS",
    "FINANCE_MANAGER",
    "PURCHASING",
    "ADMIN",
  ]),
})

export function UsersPage() {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const queryClient = useQueryClient()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [pendingCreate, setPendingCreate] = useState<CreateUserBody | null>(null)

  const usersQuery = useInfiniteQuery({
    queryKey: queryKeys.users.all,
    queryFn: ({ pageParam }) =>
      api.get<UserListResponse>(
        `/api/v1/users${buildQuery({ limit: PAGE_LIMIT, cursor: pageParam })}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })

  const createForm = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "OPERATION_MANAGER" as Role,
    },
  })

  const createMutation = useMutation({
    mutationFn: (body: CreateUserBody) =>
      api.post<UserResponse, CreateUserBody>("/api/v1/users", body),
    onSuccess: async () => {
      setErrorMessage(null)
      createForm.reset()
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
    },
    onError: (error) => {
      setErrorMessage(
        error instanceof ApiError ? error.message : t("users.createFailed"),
      )
    },
  })

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      api.post<void, ResetPasswordBody>(`/api/v1/users/${id}/password`, { password }),
    onSuccess: () => {
      setErrorMessage(null)
    },
    onError: (error) => {
      setErrorMessage(
        error instanceof ApiError ? error.message : t("users.passwordResetFailed"),
      )
    },
  })

  const patchMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: PatchUserBody }) =>
      api.patch<UserResponse, PatchUserBody>(`/api/v1/users/${id}`, body),
    onSuccess: async () => {
      setErrorMessage(null)
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
    },
    onError: (error) => {
      setErrorMessage(
        error instanceof ApiError ? error.message : t("users.updateFailed"),
      )
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete<void>(`/api/v1/users/${id}`),
    onSuccess: async () => {
      setErrorMessage(null)
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
    },
    onError: (error) => {
      setErrorMessage(
        error instanceof ApiError ? error.message : t("users.deleteFailed"),
      )
    },
  })

  const items = usersQuery.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <div className="space-y-6">
      <PageHeader title={t("users.title")} description={t("users.description")} />

      {errorMessage ? (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>{t("users.create")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            className="grid gap-3"
            onSubmit={(event) => {
              void createForm.handleSubmit((values) => setPendingCreate(values))(
                event,
              )
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">{t("auth.name")}</Label>
              <Input id="name" className="min-h-10" {...createForm.register("name")} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">{t("auth.email")}</Label>
              <Input
                id="email"
                type="email"
                className="min-h-10"
                {...createForm.register("email")}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">{t("auth.password")}</Label>
              <Input
                id="password"
                type="password"
                className="min-h-10"
                {...createForm.register("password")}
              />
              {createForm.formState.errors.password ? (
                <p role="alert" className="text-sm text-destructive">
                  {createForm.formState.errors.password.message}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="role">{t("users.role")}</Label>
              <select
                id="role"
                className="min-h-10 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                {...createForm.register("role")}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {t(`role.${role}`)}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" className="min-h-10" disabled={createMutation.isPending}>
              {t("users.create")}
            </Button>
          </form>
          <ConfirmDialog
            open={pendingCreate !== null}
            onOpenChange={(open) => {
              if (!open) {
                setPendingCreate(null)
              }
            }}
            title={t("confirm.createUser", {
              role: pendingCreate ? t(`role.${pendingCreate.role}`) : "",
            })}
            pending={createMutation.isPending}
            onConfirm={() => {
              if (pendingCreate) {
                createMutation.mutate(pendingCreate)
              }
            }}
          />
        </CardContent>
      </Card>

      <QueryStatus
        isPending={usersQuery.isPending}
        isError={usersQuery.isError}
        isFetching={usersQuery.isFetching && !usersQuery.isFetchingNextPage}
        errorMessage={usersQuery.error?.message}
        isEmpty={items.length === 0}
        emptyLabel={t("query.emptyUsers")}
        pendingLabel={t("common.loading")}
        onRetry={() => {
          void usersQuery.refetch()
        }}
      >
        <ul className="grid gap-3">
          {items.map((item) => (
            <UserRow
              key={item.id}
              item={item}
              currentUserId={currentUser?.id}
              onPatch={(body) => patchMutation.mutate({ id: item.id, body })}
              onDelete={() => deleteMutation.mutate(item.id)}
              onResetPassword={(password) =>
                resetPasswordMutation.mutateAsync({ id: item.id, password })
              }
              pending={
                patchMutation.isPending ||
                resetPasswordMutation.isPending ||
                deleteMutation.isPending
              }
            />
          ))}
        </ul>
        <LoadMore
          hasNextPage={Boolean(usersQuery.hasNextPage)}
          isFetchingNextPage={usersQuery.isFetchingNextPage}
          onLoadMore={() => {
            void usersQuery.fetchNextPage()
          }}
        />
      </QueryStatus>
    </div>
  )
}

function UserRow({
  item,
  currentUserId,
  onPatch,
  onDelete,
  onResetPassword,
  pending,
}: {
  item: User
  currentUserId?: string
  onPatch: (body: PatchUserBody) => void
  onDelete: () => void
  onResetPassword: (password: string) => Promise<unknown>
  pending: boolean
}) {
  const { t } = useTranslation()
  const [newPassword, setNewPassword] = useState("")
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [pendingRole, setPendingRole] = useState<Role | null>(null)
  const [pendingActive, setPendingActive] = useState(false)
  const [pendingPassword, setPendingPassword] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(false)
  const isSelf = item.id === currentUserId
  const confirmTitle = pendingDelete
    ? t("confirm.deleteUser")
    : pendingRole
      ? t("confirm.changeRole", { role: t(`role.${pendingRole}`) })
      : pendingActive
        ? item.isActive
          ? t("confirm.deactivateUser")
          : t("confirm.activateUser")
        : t("confirm.setPassword")

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <UserAvatar avatarUrl={item.avatarUrl} name={item.name} />
        <div>
          <p className="font-medium">{item.name}</p>
          <p className="text-sm text-muted-foreground">{item.email}</p>
          <p className="text-sm text-muted-foreground">
            {item.createdAt ? formatYangon(item.createdAt) : null}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`role-${item.id}`}>
          {t("users.role")}
        </label>
        <select
          id={`role-${item.id}`}
          className="min-h-10 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          value={item.role}
          disabled={isSelf || pending}
          onChange={(event) => {
            if (isSelf) {
              return
            }
            setPendingRole(event.target.value as Role)
          }}
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {t(`role.${role}`)}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          className="min-h-10"
          disabled={isSelf || pending}
          onClick={() => {
            if (isSelf) {
              return
            }
            setPendingActive(true)
          }}
        >
          {item.isActive ? t("users.deactivate") : t("users.activate")}
        </Button>
        {isSelf ? null : (
          <Button
            type="button"
            variant="destructive"
            className="min-h-10"
            disabled={pending}
            onClick={() => {
              setPendingDelete(true)
            }}
          >
            {t("users.delete")}
          </Button>
        )}
        {isSelf ? null : (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (newPassword.length < 8) {
                return
              }
              setPendingPassword(true)
            }}
          >
            <label className="sr-only" htmlFor={`password-${item.id}`}>
              {t("users.newPassword")}
            </label>
            <Input
              id={`password-${item.id}`}
              type="password"
              className="min-h-10 w-40"
              placeholder={t("users.newPassword")}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value)
                setPasswordMessage(null)
              }}
            />
            <Button
              type="submit"
              variant="outline"
              className="min-h-10"
              disabled={pending || newPassword.length < 8}
            >
              {t("users.setPassword")}
            </Button>
            {passwordMessage ? (
              <p role="status" className="text-sm text-muted-foreground">
                {passwordMessage}
              </p>
            ) : null}
          </form>
        )}
        <ConfirmDialog
          open={
            pendingRole !== null ||
            pendingActive ||
            pendingPassword ||
            pendingDelete
          }
          onOpenChange={(open) => {
            if (!open) {
              setPendingRole(null)
              setPendingActive(false)
              setPendingPassword(false)
              setPendingDelete(false)
            }
          }}
          title={confirmTitle}
          pending={pending}
          onConfirm={() => {
            if (pendingDelete) {
              onDelete()
              return
            }
            if (pendingRole) {
              onPatch({ role: pendingRole })
              return
            }
            if (pendingActive) {
              onPatch({ isActive: !item.isActive })
              return
            }
            if (pendingPassword) {
              void onResetPassword(newPassword).then(() => {
                setNewPassword("")
                setPasswordMessage(t("users.passwordReset"))
              })
            }
          }}
        />
      </div>
    </li>
  )
}
