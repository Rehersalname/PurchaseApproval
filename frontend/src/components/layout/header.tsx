import {
  ClipboardListIcon,
  HouseIcon,
  LogInIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { NavLink } from "react-router"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ModeToggle } from "@/components/mode-toggle"
import { NotificationBell } from "@/components/layout/notification-bell"
import { Button, buttonVariants } from "@/components/ui/button"
import { NaraMark } from "@/components/nara-mark"
import { UserAvatar } from "@/components/user-avatar"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/features/auth/use-auth"
import { cn } from "@/lib/utils"

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "inline-flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm",
    isActive
      ? "font-semibold text-foreground underline decoration-2 underline-offset-4"
      : "text-muted-foreground hover:text-foreground",
  )

export function Header() {
  const { t } = useTranslation()
  const { user, isAuthenticated, logout } = useAuth()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const canManageUsers = user?.role === "ADMIN" || user?.role === "BOSS"

  return (
    <header className="border-b bg-background">
      <div className="container mx-auto flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
          <NavLink
            to="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <NaraMark className="size-8" />
            <span className="font-heading text-base font-semibold tracking-wide">
              {t("app.name")}
            </span>
          </NavLink>
          <nav aria-label={t("app.name")} className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center">
            <NavLink to="/" className={navLinkClass} end>
              <HouseIcon className="size-4" />
              {t("nav.home")}
            </NavLink>
            <NavLink to="/requests" className={navLinkClass}>
              <ClipboardListIcon className="size-4" />
              {t("nav.requests")}
            </NavLink>
            <NavLink to="/reports" className={navLinkClass}>
              {t("nav.reports")}
            </NavLink>
            <NavLink to="/profile" className={navLinkClass}>
              <UserIcon className="size-4" />
              {t("nav.profile")}
            </NavLink>
            <NavLink to="/settings" className={navLinkClass}>
              <SettingsIcon className="size-4" />
              {t("nav.settings")}
            </NavLink>
            {canManageUsers ? (
              <NavLink to="/users" className={navLinkClass}>
                <UsersIcon className="size-4" />
                {t("nav.users")}
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <NotificationBell />
          <ModeToggle />
          {isAuthenticated && user ? (
            <>
              <NavLink
                to="/profile"
                aria-label={user.name}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <UserAvatar
                  avatarUrl={user.avatarUrl}
                  name={user.name}
                  size="default"
                />
              </NavLink>
              <Button
                type="button"
                variant="outline"
                className="min-h-10"
                onClick={() => setLogoutOpen(true)}
              >
                <LogOutIcon />
                {t("nav.logout")}
              </Button>
              <ConfirmDialog
                open={logoutOpen}
                onOpenChange={setLogoutOpen}
                title={t("confirm.logout")}
                onConfirm={logout}
              />
            </>
          ) : (
            <NavLink
              to="/login"
              className={cn(buttonVariants({ variant: "outline" }), "min-h-10")}
            >
              <LogInIcon />
              {t("nav.login")}
            </NavLink>
          )}
        </div>
      </div>
      <Separator />
    </header>
  )
}
