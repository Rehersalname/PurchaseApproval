import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"
import { PageHeader } from "@/components/page-header"
import { QueryStatus } from "@/components/query-status"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/features/auth/use-auth"
import { registerSchema } from "@/features/auth/schemas"
import { queryKeys } from "@/features/queues/query-keys"
import { api, ApiError } from "@/lib/api-client"
import { formatYangon } from "@/lib/datetime"
import type {
  CreateUserBody,
  PatchUserBody,
  Role,
  User,
  UserListResponse,
  UserResponse,
} from "@/types/api"

const ROLES: Role[] = ["BUYER", "MANAGER", "BOSS", "ADMIN"]

const createUserSchema = registerSchema.extend({
  role: z.enum(["BUYER", "MANAGER", "BOSS", "ADMIN"]),
})

export function UsersPage() {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const queryClient = useQueryClient()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const usersQuery = useQuery({
    queryKey: queryKeys.users.all,
    queryFn: () => api.get<UserListResponse>("/api/v1/users"),
  })

  const createForm = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "BUYER" as Role,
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

  const items = usersQuery.data?.items ?? []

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
              void createForm.handleSubmit((values) =>
                createMutation.mutate(values),
              )(event)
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
        </CardContent>
      </Card>

      <QueryStatus
        isPending={usersQuery.isPending}
        isError={usersQuery.isError}
        isFetching={usersQuery.isFetching}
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
              pending={patchMutation.isPending}
            />
          ))}
        </ul>
      </QueryStatus>
    </div>
  )
}

function UserRow({
  item,
  currentUserId,
  onPatch,
  pending,
}: {
  item: User
  currentUserId?: string
  onPatch: (body: PatchUserBody) => void
  pending: boolean
}) {
  const { t } = useTranslation()
  const isSelf = item.id === currentUserId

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
            onPatch({ role: event.target.value as Role })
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
            onPatch({ isActive: !item.isActive })
          }}
        >
          {item.isActive ? t("users.deactivate") : t("users.activate")}
        </Button>
      </div>
    </li>
  )
}
