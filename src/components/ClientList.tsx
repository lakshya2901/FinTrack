import { useMemo } from "react"
import { Search, Plus, Trash2, BookOpen, BadgeCheck, Building2, ListFilter as Filter } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Card, CardContent } from "@/components/ui/card"
import { useFinanceStore } from "@/store/financeStore"
import {
  calcTotalPayable,
  formatCurrency,
  formatDate,
} from "@/lib/calculations"
import { COMPANIES, type Company, getClientDisplayName } from "@/types/finance"
import { Progress } from "@/components/ui/progress"
import { useDebounce } from "@/hooks/use-debounce"

export function ClientList() {
  const {
    clients,
    payments,
    filterCompany,
    setFilterCompany,
    filterSearch,
    setFilterSearch,
    removeClient,
    selectClient,
    setActiveView,
    loadPayments,
  } = useFinanceStore()

  // Debounce search for performance
  const debouncedSearch = useDebounce(filterSearch, 300)

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      const matchCompany =
        filterCompany === "All" || c.company === filterCompany
      const q = debouncedSearch.toLowerCase()
      const matchSearch =
        !q ||
        c.client_name.toLowerCase().includes(q) ||
        c.agreement_code.toLowerCase().includes(q) ||
        c.vehicle_no.toLowerCase().includes(q)
      return matchCompany && matchSearch
    })
  }, [clients, filterCompany, debouncedSearch])

  const handleOpenLedger = async (clientId: string) => {
    await loadPayments(clientId)
    selectClient(clientId)
    setActiveView("ledger")
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="px-4 md:px-6 py-4 border-b border-border flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <Input
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            placeholder="Search by name, agreement or vehicle..."
            className="border-0 shadow-none focus-visible:ring-0 p-0 h-auto"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="size-4 text-muted-foreground" />
          <Select
            value={filterCompany}
            onValueChange={(v) => setFilterCompany(v as Company | "All")}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Companies</SelectItem>
              {COMPANIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button onClick={() => setActiveView("new-client")} size="sm">
          <Plus className="mr-2 size-4" />
          New Client
        </Button>
      </div>

      {/* Results count */}
      <div className="px-4 md:px-6 py-2 border-b border-border">
        <p className="text-xs text-muted-foreground">
          {filtered.length} client{filtered.length !== 1 ? "s" : ""}
          {filterSearch || filterCompany !== "All" ? " (filtered)" : ""}
        </p>
      </div>

      {/* List */}
      <div className="flex-1 overflow-auto p-4 md:p-6">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <Building2 className="size-12 text-muted-foreground/30" />
            <div className="text-center">
              <p className="text-sm font-medium">No clients found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {filterSearch || filterCompany !== "All"
                  ? "Try adjusting your filters"
                  : "Add your first client to get started"}
              </p>
            </div>
            {!filterSearch && filterCompany === "All" && (
              <Button onClick={() => setActiveView("new-client")}>
                <Plus className="mr-2 size-4" />
                Add Client
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((client) => {
              const clientPayments = payments[client.id] ?? []
              const totalPayable = calcTotalPayable(
                client.installment_amount,
                client.num_installments
              )
              const received = clientPayments.reduce(
                (s, p) => s + p.received_amount,
                0
              )
              const rawProgress =
                totalPayable > 0 ? (received / totalPayable) * 100 : 0
              const progress = Math.min(100, rawProgress)
              const isGandhar = client.company === "Gandhar Investment"

              return (
                <Card
                  key={client.id}
                  className="cursor-pointer hover:border-primary/50 transition-colors group"
                  onClick={() => handleOpenLedger(client.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="size-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
                          {client.client_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold truncate">
                              {getClientDisplayName(client)}
                            </p>
                            {client.rc_endorsed && (
                              <BadgeCheck className="size-3.5 text-emerald-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {client.vehicle_no}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={isGandhar ? "default" : "secondary"}
                        className="text-[10px] shrink-0"
                      >
                        {isGandhar ? "Gandhar" : "Mahalaxmi"}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs mb-3">
                      <div>
                        <span className="text-muted-foreground">Code </span>
                        <span className="font-mono font-medium">
                          {client.agreement_code}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Date </span>
                        <span>{formatDate(client.agreement_date)}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Inst </span>
                        <span>
                          {formatCurrency(client.installment_amount)} ×{" "}
                          {client.num_installments}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Balance </span>
                        <span className="font-semibold">
                          {formatCurrency(Math.max(0, totalPayable - received))}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">
                          Collection Progress
                        </span>
                        <span className="font-medium">
                          {progress.toFixed(0)}%
                        </span>
                      </div>
                      <Progress value={progress} className="h-1.5" />
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs h-7 px-2"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleOpenLedger(client.id)
                        }}
                      >
                        <BookOpen className="mr-1.5 size-3" />
                        Open Ledger
                      </Button>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation()
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Client</AlertDialogTitle>
                            <AlertDialogDescription>
                              Permanently delete{" "}
                              <strong>{client.client_name}</strong> and all
                              their payment records? This cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={async () => {
                                await removeClient(client.id)
                              }}
                              className="bg-destructive text-white hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
