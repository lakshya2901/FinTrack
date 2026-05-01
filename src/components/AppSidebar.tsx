import { LayoutDashboard, Users, BookOpen, CirclePlus as PlusCircle, Building2, ChevronRight } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Badge } from "@/components/ui/badge"
import { useFinanceStore } from "@/store/financeStore"
import { COMPANIES } from "@/types/finance"

const navItems = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    view: "dashboard" as const,
  },
  {
    label: "Clients",
    icon: Users,
    view: "clients" as const,
  },
  {
    label: "New Client",
    icon: PlusCircle,
    view: "new-client" as const,
  },
]

export function AppSidebar() {
  const { activeView, setActiveView, clients, filterCompany, setFilterCompany } =
    useFinanceStore()

  const gandharCount = clients.filter(
    (c) => c.company === "Gandhar Investment"
  ).length
  const mahalaxmiCount = clients.filter(
    (c) => c.company === "Mahalaxmi Finance"
  ).length

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-1">
          <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground shrink-0">
            <BookOpen className="size-4" />
          </div>
          <div className="flex flex-col group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-semibold leading-tight">
              FinTrack
            </span>
            <span className="text-xs text-muted-foreground">
              Installment Ledger
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.view}>
                  <SidebarMenuButton
                    isActive={activeView === item.view}
                    onClick={() => setActiveView(item.view)}
                    tooltip={item.label}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Companies</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={filterCompany === "All"}
                  onClick={() => {
                    setFilterCompany("All")
                    setActiveView("clients")
                  }}
                  tooltip="All Companies"
                >
                  <Building2 />
                  <span>All Companies</span>
                  <Badge variant="secondary" className="ml-auto group-data-[collapsible=icon]:hidden">
                    {clients.length}
                  </Badge>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {COMPANIES.map((company) => {
                const count =
                  company === "Gandhar Investment" ? gandharCount : mahalaxmiCount
                return (
                  <SidebarMenuItem key={company}>
                    <SidebarMenuButton
                      isActive={filterCompany === company}
                      onClick={() => {
                        setFilterCompany(company)
                        setActiveView("clients")
                      }}
                      tooltip={company}
                    >
                      <ChevronRight />
                      <span className="truncate">{company}</span>
                      <Badge variant="secondary" className="ml-auto group-data-[collapsible=icon]:hidden">
                        {count}
                      </Badge>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="px-2 py-1 group-data-[collapsible=icon]:hidden">
          <p className="text-xs text-muted-foreground">
            Total Clients: {clients.length}
          </p>
          <p className="text-[10px] text-muted-foreground/60 mt-1">
            © {new Date().getFullYear()} Made by Lakshya Babel
          </p>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
