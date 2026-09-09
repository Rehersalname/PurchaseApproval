import { Outlet } from "react-router"
import { Header } from "@/components/layout/header"

export function AppLayout() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <Header />
      <main className="container mx-auto px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
