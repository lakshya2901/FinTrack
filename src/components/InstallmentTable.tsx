import { useMemo, useState, memo } from "react"
import { Download, Plus, Printer, Trash2, CreditCard as Edit2, ChevronLeft, CircleCheck as CheckCircle2, CircleAlert as AlertCircle, Clock, BadgeCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
import { Card as _Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useFinanceStore } from "@/store/financeStore"
import {
  generateSchedule,
  formatCurrency,
  formatDate,
  calcTotalPayable,
  calculateEarlySettlement,
  exportToCSV,
  formatAsDateInput,
} from "@/lib/calculations"
import { parse, parseISO, isValid, format } from "date-fns"
import { PaymentForm } from "@/components/PaymentForm"
import { ClientForm } from "@/components/ClientForm"
import { TallyImport } from "@/components/TallyImport"
import { getClientDisplayName } from "@/types/finance"
import type { InstallmentRow } from "@/types/finance"
import { useDebounce } from "@/hooks/use-debounce"

const RowStatus = memo(function RowStatus({ row }: { row: InstallmentRow }) {
  if (!row.received_date) {
    return (
      <Badge variant="outline" className="text-xs gap-1">
        <Clock className="size-3" />
        Pending
      </Badge>
    )
  }
  if (row.days_delay > 0) {
    return (
      <Badge
        variant="destructive"
        className="text-xs gap-1 bg-destructive/10 text-destructive border-destructive/20"
      >
        <AlertCircle className="size-3" />
        Delayed {row.days_delay}d
      </Badge>
    )
  }
  return (
    <Badge
      variant="secondary"
      className="text-xs gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:text-emerald-400 dark:border-emerald-800"
    >
      <CheckCircle2 className="size-3" />
      On time
    </Badge>
  )
})

export function InstallmentTable() {
  const {
    selectedClientId,
    clients,
    payments,
    removePayment,
    setActiveView,
    selectClient,
    settlementDate,
    setSettlementDate,
  } = useFinanceStore()

  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [selectedInstNo, setSelectedInstNo] = useState(1)
  const [editMode, setEditMode] = useState(false)
  const [settlementStr, setSettlementStr] = useState(
    settlementDate ? format(parseISO(settlementDate), "dd/MM/yyyy") : format(new Date(), "dd/MM/yyyy")
  )

  const handleSettlementChange = (val: string) => {
    const formatted = formatAsDateInput(val)
    setSettlementStr(formatted)
    const parsed = parse(formatted, "dd/MM/yyyy", new Date())
    if (isValid(parsed)) {
      setSettlementDate(format(parsed, "yyyy-MM-dd"))
    }
  }

  const client = useMemo(
    () => clients.find((c) => c.id === selectedClientId),
    [clients, selectedClientId]
  )

  const clientPayments = useMemo(
    () => (selectedClientId ? (payments[selectedClientId] ?? []) : []),
    [payments, selectedClientId]
  )

  // Debounce settlement date to avoid excessive recalculations
  const debouncedSettlementDate = useDebounce(settlementDate, 400)

  const schedule = useMemo(
    () => (client ? generateSchedule(client, clientPayments, debouncedSettlementDate) : []),
    [client, clientPayments, debouncedSettlementDate]
  )

  if (!client) {
    return (
      <div className="flex h-full items-center justify-center p-10 text-muted-foreground">
        Select a client to view their installment ledger.
      </div>
    )
  }

  if (editMode) {
    return (
      <ClientForm
        editClient={client}
        onSuccess={() => setEditMode(false)}
        onCancel={() => setEditMode(false)}
      />
    )
  }

  const totalPayable = calcTotalPayable(
    client.installment_amount,
    client.num_installments
  )
  const totalReceived = clientPayments.reduce(
    (s, p) => s + p.received_amount,
    0
  )
  const totalPending = totalPayable - totalReceived
  const totalPenalty = schedule.reduce((s, r) => s + r.afc_recv, 0)
  const displayName = getClientDisplayName(client)
  const companyName = client.company
  const totalInterest = (client.loan_amount * client.interest_rate / 100) * client.num_installments
  const regularSettlementAmount = Math.max(0, totalPending) + totalPenalty
  const earlySettlement = calculateEarlySettlement(
    client,
    schedule,
    debouncedSettlementDate
  )
  const settlementAmount = earlySettlement?.total ?? regularSettlementAmount

  const openPaymentModal = (instNo: number) => {
    setSelectedInstNo(instNo)
    setPaymentModalOpen(true)
  }

  return (
    <div className="flex flex-col h-full print:block">
      {/* ===== SCREEN HEADER (hidden on print) ===== */}
      <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4 flex-wrap print:hidden">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              selectClient(null)
              setActiveView("clients")
            }}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold">{displayName}</h1>
              {client.rc_endorsed && (
                <BadgeCheck className="size-4 text-emerald-500" />
              )}
              <Badge variant={client.company === "Gandhar Investment" ? "default" : "secondary"}>
                {client.company === "Gandhar Investment" ? "Gandhar" : "Mahalaxmi"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {client.agreement_code} · {client.vehicle_no} ·{" "}
              {client.num_installments} installments
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <TallyImport client={client} />
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCSV(schedule, client, settlementStr)}
          >
            <Download className="mr-2 size-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="mr-2 size-4" />
            Print
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditMode(true)}
          >
            <Edit2 className="mr-2 size-4" />
            Edit
          </Button>
        </div>
      </div>

      {/* Settlement Date Input (hidden on print) */}
      <div className="px-6 py-3 bg-muted/30 border-b border-border flex items-center gap-4 print:hidden">
        <label className="text-sm font-medium">Settlement Date:</label>
        <input
          type="text"
          value={settlementStr}
          onChange={(e) => handleSettlementChange(e.target.value)}
          placeholder="DD/MM/YYYY"
          className="px-3 py-1.5 text-sm border border-input rounded-md bg-background w-32"
        />
      </div>

      {/* Summary strip (hidden on print — will show in settlement summary) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border-b border-border print:hidden">
        {[
          { label: "Total Payable", value: formatCurrency(totalPayable) },
          {
            label: "Total Received",
            value: formatCurrency(totalReceived),
            highlight: "success",
          },
          {
            label: "Balance",
            value: formatCurrency(Math.max(0, totalPending)),
            highlight: totalPending > 0 ? "warning" : "success",
          },
          {
            label: "Total AFC Penalty",
            value: formatCurrency(totalPenalty),
            highlight: totalPenalty > 0 ? "destructive" : undefined,
          },
        ].map((s) => (
          <div key={s.label} className="bg-card px-4 py-3">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p
              className={`text-sm font-bold mt-0.5 ${s.highlight === "success"
                ? "text-emerald-600 dark:text-emerald-400"
                : s.highlight === "warning"
                  ? "text-amber-600 dark:text-amber-400"
                  : s.highlight === "destructive"
                    ? "text-destructive"
                    : ""
                }`}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto print:overflow-visible">
        <Table className="w-full">
          <TableHeader className="sticky top-0 bg-background z-10 print:static">
            <TableRow className="hidden print:table-row print-document-header-row">
              <TableHead colSpan={8} className="print-document-header-cell">
                <section className="print-document-header">
                  <div className="print-doc-title">
                    <div>
                      <p className="print-doc-kicker">Installment Account Statement</p>
                      <h1>{companyName}</h1>
                    </div>
                    <div className="print-doc-meta" aria-label="Statement dates">
                      <div>
                        <span>Settlement Date</span>
                        <strong>{settlementStr}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="print-details-grid">
                    <div className="print-detail-panel print-detail-panel-client">
                      <h2>Client Details</h2>
                      <div className="print-field">
                        <span>Name</span>
                        <strong>{displayName}</strong>
                      </div>
                      <div className="print-field">
                        <span>Mobile</span>
                        <strong>{client.mobile_number || "-"}</strong>
                      </div>
                    </div>

                    <div className="print-detail-panel">
                      <h2>Agreement</h2>
                      <div className="print-field">
                        <span>Code</span>
                        <strong>{client.agreement_code}</strong>
                      </div>
                      <div className="print-field">
                        <span>Date</span>
                        <strong>{formatDate(client.agreement_date)}</strong>
                      </div>
                    </div>

                    <div className="print-detail-panel">
                      <h2>Vehicle Details</h2>
                      <div className="print-field">
                        <span>Vehicle</span>
                        <strong>{client.vehicle_no}</strong>
                      </div>
                      <div className="print-field">
                        <span>RC Endorsed</span>
                        <strong>{client.rc_endorsed ? "Yes" : "No"}</strong>
                      </div>
                    </div>
                  </div>
                </section>
              </TableHead>
            </TableRow>
            <TableRow>
              <TableHead className="w-16">Inst #</TableHead>
              <TableHead>Install Amt</TableHead>
              <TableHead>Remittance Date</TableHead>
              <TableHead>Recv Amt</TableHead>
              <TableHead>Recv Date</TableHead>
              <TableHead>Balance</TableHead>
              <TableHead>Days</TableHead>
              <TableHead>AFC Recv</TableHead>
              <TableHead className="print:hidden">Status</TableHead>
              <TableHead className="w-20 print:hidden">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {schedule.map((row, idx) => {
              const isDelayed = row.days_delay > 0
              const isPending = !row.received_date
              // Check if this is a continuation row (same installment as previous)
              const prevRow = idx > 0 ? schedule[idx - 1] : null
              const isContinuation = prevRow && prevRow.installment_no === row.installment_no

              return (
                <TableRow
                  key={`${row.installment_no}-${idx}`}
                  className={
                    isDelayed
                      ? "bg-destructive/5 hover:bg-destructive/10"
                      : isPending
                        ? "bg-amber-500/5 hover:bg-amber-500/10"
                        : ""
                  }
                >
                  <TableCell className="print-data-cell text-base">
                    {!isContinuation ? (
                      <div className="flex items-center gap-1">
                        <span className="font-mono font-semibold text-base">
                          {row.installment_no}
                        </span>
                        {row.is_partial && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1 py-0 h-4"
                          >
                            partial
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs">↳</span>
                    )}
                  </TableCell>
                  <TableCell className="print-data-cell font-mono text-base">
                    {!isContinuation ? formatCurrency(row.installment_amount) : ""}
                  </TableCell>
                  <TableCell className="print-data-cell text-base">
                    {!isContinuation ? formatDate(row.remittance_date) : ""}
                  </TableCell>
                  <TableCell className="print-data-cell font-mono text-base">
                    {row.received_amount > 0
                      ? formatCurrency(row.received_amount)
                      : "—"}
                  </TableCell>
                  <TableCell className="print-data-cell text-base">
                    {formatDate(row.received_date)}
                  </TableCell>
                  <TableCell className="print-data-cell font-mono text-base font-semibold">
                    {formatCurrency(row.balance_amount)}
                  </TableCell>
                  <TableCell className="print-data-cell text-base">
                    {row.days_delay > 0 ? (
                      <span className="text-destructive font-semibold text-base">
                        {row.days_delay}d
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-base">0</span>
                    )}
                  </TableCell>
                  <TableCell className="print-data-cell font-mono text-base">
                    {row.afc_recv > 0 ? (
                      <span className="text-destructive">
                        {formatCurrency(row.afc_recv)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="print:hidden">
                    <RowStatus row={row} />
                  </TableCell>
                  <TableCell className="print:hidden">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openPaymentModal(row.installment_no)}
                        title="Add payment"
                      >
                        <Plus className="size-3.5" />
                      </Button>
                      {row.payment_id && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-destructive hover:text-destructive"
                              title="Delete payment"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Payment</AlertDialogTitle>
                              <AlertDialogDescription>
                                Remove this payment entry? This action cannot be
                                undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() =>
                                  removePayment(row.payment_id!, client.id)
                                }
                                className="bg-destructive text-white hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}

            {schedule.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="text-center py-10 text-muted-foreground">
                  No schedule generated yet. Check client data.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Settlement Summary Section (shows both on screen and print) */}
      {schedule.length > 0 && (
        <div className="border-t-2 border-border px-6 py-6 bg-card print:bg-white print:border-t print:border-black print-settlement">
          <div className="print-settlement-heading">
            <h3 className="text-sm font-bold mb-4 text-foreground print:text-black">SETTLEMENT CALCULATION</h3>
            <span className="hidden print:inline">As of {settlementStr}</span>
          </div>

          <div className="grid grid-cols-3 md:grid-cols-3 gap-4 print-settlement-grid">
            
            <div>
              <div className="text-xs text-muted-foreground mb-1 print:text-black">Loan Amount</div>
              <div className="text-lg font-bold print:text-base">{formatCurrency(client.loan_amount)}</div>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1 print:text-black">Total Interest</div>
              <div className="text-lg font-bold print:text-base text-amber-600 print:text-black">{formatCurrency(totalInterest)}</div>
            </div>

            <div className="print-settlement-closing-cell">
              <div className="text-xs text-muted-foreground mb-1 print:text-black">Total Payable</div>
              <div className="text-lg font-bold print:text-base">{formatCurrency(totalPayable)}</div>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1 print:text-black">Installment Balance</div>
              <div className="text-lg font-bold print:text-base">{formatCurrency(Math.max(0, totalPending))}</div>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1 print:text-black">AFC Due</div>
              <div className="text-lg font-bold text-destructive print:text-base print:text-black">{formatCurrency(totalPenalty)}</div>
            </div>

            <div className="border-t-2 border-foreground pt-4 md:border-t-0 md:pt-0 print:border-t-0 print:pt-0 print-settlement-total print-settlement-closing-cell">
              <div className="text-xs font-semibold text-muted-foreground mb-1 print:text-black">TOTAL SETTLEMENT</div>
              <div className="text-xl font-extrabold text-primary print:text-base print:text-black">
                {formatCurrency(settlementAmount)}
              </div>
            </div>
          </div>

          {earlySettlement && (
            <div className="mt-4 rounded-md border border-border bg-muted/30 p-4 print:bg-white print:border-black">
              <div className="flex items-center justify-between gap-4 mb-3">
                <div>
                  <h4 className="text-sm font-bold text-foreground print:text-black">
                    EARLY SETTLEMENT BREAKUP
                  </h4>
                  <p className="text-xs text-muted-foreground print:text-black">
                    Due installments + next {client.early_settlement_interest_installments} full installments + principal-only balance
                  </p>
                </div>
                <Badge variant="outline" className="print:hidden">
                  Principal {formatCurrency(earlySettlement.principal_installment_amount)}
                </Badge>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <div className="text-xs text-muted-foreground print:text-black">
                    Due Till Date ({earlySettlement.due_installments_count})
                  </div>
                  <div className="text-base font-bold print:text-black">
                    {formatCurrency(earlySettlement.due_installments_amount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground print:text-black">
                    Next Full Inst ({earlySettlement.upcoming_full_interest_count})
                  </div>
                  <div className="text-base font-bold print:text-black">
                    {formatCurrency(earlySettlement.upcoming_full_interest_amount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground print:text-black">
                    Principal Only ({earlySettlement.future_principal_count})
                  </div>
                  <div className="text-base font-bold print:text-black">
                    {formatCurrency(earlySettlement.future_principal_amount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground print:text-black">
                    AFC Due
                  </div>
                  <div className="text-base font-bold text-destructive print:text-black">
                    {formatCurrency(earlySettlement.afc_due)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex justify-between items-center text-xs text-muted-foreground print:text-black">
            <div className="hidden print:block font-medium">
              © FinTrack. Made by Lakshya Babel
            </div>
          </div>
        </div>
      )}

      {/* Footer totals - Compact version (hidden on print) */}
      {schedule.length > 0 && (
        <div className="border-t border-border px-6 py-3 flex items-center gap-6 text-sm bg-muted/30 flex-wrap print:hidden">
          <span className="text-muted-foreground">
            {schedule.length} entries
          </span>
          <Separator orientation="vertical" className="h-4" />
          <span>
            Received:{" "}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(totalReceived)}
            </span>
          </span>
          <span>
            Pending:{" "}
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {formatCurrency(Math.max(0, totalPending))}
            </span>
          </span>
          <span>
            AFC:{" "}
            <span className="font-semibold text-destructive">
              {formatCurrency(totalPenalty)}
            </span>
          </span>
        </div>
      )}

      <PaymentForm
        clientId={client.id}
        installmentNo={selectedInstNo}
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
      />
    </div>
  )
}
