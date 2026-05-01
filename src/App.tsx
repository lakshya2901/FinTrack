import { useEffect, lazy, Suspense } from "react"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { Toaster } from "@/components/ui/sonner"
import { AppSidebar } from "@/components/AppSidebar"
import { useFinanceStore } from "@/store/financeStore"
import { ModeToggle } from "@/components/mode-toggle"
import { Skeleton } from "@/components/ui/skeleton"

// ─── Lazy‑loaded views (code splitting) ─────────────────────
const Dashboard = lazy(() =>
  import("@/components/Dashboard").then((m) => ({ default: m.Dashboard }))
)
const ClientList = lazy(() =>
  import("@/components/ClientList").then((m) => ({ default: m.ClientList }))
)
const ClientForm = lazy(() =>
  import("@/components/ClientForm").then((m) => ({ default: m.ClientForm }))
)
const InstallmentTable = lazy(() =>
  import("@/components/InstallmentTable").then((m) => ({
    default: m.InstallmentTable,
  }))
)

// ─── Loading fallback ───────────────────────────────────────
function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}

function BreadcrumbTitle() {
  const { activeView, selectedClientId, clients } = useFinanceStore()
  const titles: Record<string, string> = {
    dashboard: "Dashboard",
    clients: "Clients",
    "new-client": "New Client",
    ledger: "Ledger",
  }
  const client = clients.find((c) => c.id === selectedClientId)

  if (activeView === "ledger" && client) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Clients</span>
        <span className="text-muted-foreground">/</span>
        <span className="font-medium">{client.client_name}</span>
      </div>
    )
  }

  return (
    <span className="text-sm font-medium">{titles[activeView] ?? "FinTrack"}</span>
  )
}

export function App() {
  const { loadClients, loadAllPayments, activeView } = useFinanceStore()

  useEffect(() => {
    loadClients()
    loadAllPayments()
  }, [loadClients, loadAllPayments])

  const renderView = () => {
    switch (activeView) {
      case "dashboard":
        return <Dashboard />
      case "clients":
        return <ClientList />
      case "new-client":
        return <ClientForm />
      case "ledger":
        return <InstallmentTable />
      default:
        return <Dashboard />
    }
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <AppSidebar />
      <SidebarInset>
        {/* Header */}
        <header className="flex h-12 items-center gap-2 px-4 border-b border-border shrink-0 print:hidden">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="h-4" />
          <BreadcrumbTitle />
          <div className="ml-auto">
            <ModeToggle />
          </div>
        </header>

        {/* Main content — lazy loaded with suspense */}
        <div className="flex-1 overflow-auto">
          <Suspense fallback={<PageSkeleton />}>{renderView()}</Suspense>
        </div>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  )
}

export default App
