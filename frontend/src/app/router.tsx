import { createBrowserRouter } from "react-router"
import { AppLayout } from "@/components/layout/app-layout"
import { GuestRoute } from "@/features/auth/guest-route"
import { ProtectedRoute } from "@/features/auth/protected-route"
import { RoleRoute } from "@/features/auth/role-route"
import { HomePage } from "@/pages/home-page"
import { LoginPage } from "@/pages/login-page"
import { NewRequestPage } from "@/pages/new-request-page"
import { ProfilePage } from "@/pages/profile-page"
import { RegisterPage } from "@/pages/register-page"
import { ReportsPage } from "@/pages/reports-page"
import { RequestDetailPage } from "@/pages/request-detail-page"
import { RequestsPage } from "@/pages/requests-page"
import { SettingsPage } from "@/pages/settings-page"
import { UsersPage } from "@/pages/users-page"

export const routeConfig = [
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "profile", element: <ProfilePage /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "requests", element: <RequestsPage /> },
          { path: "requests/new", element: <NewRequestPage /> },
          { path: "requests/:id", element: <RequestDetailPage /> },
          { path: "reports", element: <ReportsPage /> },
          {
            element: <RoleRoute allow={["ADMIN", "BOSS"]} />,
            children: [{ path: "users", element: <UsersPage /> }],
          },
        ],
      },
      {
        element: <GuestRoute />,
        children: [
          { path: "login", element: <LoginPage /> },
          { path: "register", element: <RegisterPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routeConfig)
