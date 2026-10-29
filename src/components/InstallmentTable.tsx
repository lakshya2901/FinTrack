import { Fragment, useMemo, useState, memo } from "react"
import { Download, Plus, Printer, Trash2, CreditCard as Edit2, ChevronLeft, CircleCheck as CheckCircle2, CircleAlert as AlertCircle, Clock, BadgeCheck, CalendarDays } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  calculateSettlementInterest,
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

interface InsuranceEntry {
  id: string
  paidDate: string
  amount: number
  chargeInterest: boolean
  interestRate: number
}

interface InsuranceEntryDraft {
  id: string
  paidDate: string
  amount: string
  chargeInterest: boolean
  interestRate: string
}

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

function formatDayOrdinal(dateStr: string): string {
  const day = Number(format(parseISO(dateStr), "d"))
  const dayPadded = String(day).padStart(2, "0")
  const lastTwoDigits = day % 100

  if (lastTwoDigits >= 11 && lastTwoDigits <= 13) {
    return `${dayPadded}th`
  }

  switch (day % 10) {
    case 1:
      return `${dayPadded}st`
    case 2:
      return `${dayPadded}nd`
    case 3:
      return `${dayPadded}rd`
    default:
      return `${dayPadded}th`
  }
}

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
  const [settlementDialogOpen, setSettlementDialogOpen] = useState(false)
  const [interestThroughDate, setInterestThroughDate] = useState("")
  const [monthlyInterestRate, setMonthlyInterestRate] = useState(3)
  const [extraPayment, setExtraPayment] = useState<{ date: string; amount: number } | null>(null)
  const [insurancePaid, setInsurancePaid] = useState(false)
  const [insuranceEntries, setInsuranceEntries] = useState<InsuranceEntry[]>([])
  const [draftSettlementStr, setDraftSettlementStr] = useState("")
  const [draftInterestThroughStr, setDraftInterestThroughStr] = useState("")
  const [draftMonthlyInterestRate, setDraftMonthlyInterestRate] = useState("3")
  const [draftPaymentDateStr, setDraftPaymentDateStr] = useState("")
  const [draftPaymentAmount, setDraftPaymentAmount] = useState("")
  const [draftInsurancePaid, setDraftInsurancePaid] = useState(false)
  const [draftInsuranceEntries, setDraftInsuranceEntries] = useState<InsuranceEntryDraft[]>([])
  const [settlementDateError, setSettlementDateError] = useState("")
  const [settlementStr, setSettlementStr] = useState(
    settlementDate ? format(parseISO(settlementDate), "dd/MM/yyyy") : format(new Date(), "dd/MM/yyyy")
  )

  const openSettlementDialog = () => {
    setDraftSettlementStr(settlementStr)
    setDraftInterestThroughStr(
      interestThroughDate ? format(parseISO(interestThroughDate), "dd/MM/yyyy") : ""
    )
    setDraftMonthlyInterestRate(String(monthlyInterestRate))
    setDraftPaymentDateStr(
      extraPayment ? format(parseISO(extraPayment.date), "dd/MM/yyyy") : ""
    )
    setDraftPaymentAmount(
      extraPayment ? new Intl.NumberFormat("en-IN").format(extraPayment.amount) : ""
    )
    setDraftInsurancePaid(insurancePaid)
    setDraftInsuranceEntries(insuranceEntries.map((entry) => ({
      id: entry.id,
      paidDate: format(parseISO(entry.paidDate), "dd/MM/yyyy"),
      amount: new Intl.NumberFormat("en-IN").format(entry.amount),
      chargeInterest: entry.chargeInterest,
      interestRate: String(entry.interestRate),
    })))
    setSettlementDateError("")
    setSettlementDialogOpen(true)
  }

  const parseDateInput = (value: string) => {
    const parsed = parse(value, "dd/MM/yyyy", new Date())
    return isValid(parsed) && format(parsed, "dd/MM/yyyy") === value ? parsed : null
  }

  const applySettlementDates = () => {
    const settlement = parseDateInput(draftSettlementStr)
    const through = draftInterestThroughStr.trim()
      ? parseDateInput(draftInterestThroughStr)
      : null
    const paymentDate = draftPaymentDateStr.trim()
      ? parseDateInput(draftPaymentDateStr)
      : null
    const paymentAmount = Number(draftPaymentAmount.replace(/,/g, ""))
    const rate = Number(draftMonthlyInterestRate)
    const hasPaymentDetails = !!draftPaymentDateStr.trim() || !!draftPaymentAmount.trim()
    const parsedInsuranceEntries = draftInsuranceEntries.map((entry) => ({
      id: entry.id,
      date: parseDateInput(entry.paidDate),
      amount: Number(entry.amount.replace(/,/g, "")),
      chargeInterest: entry.chargeInterest,
      interestRate: Number(entry.interestRate),
    }))

    if (!settlement) {
      setSettlementDateError("Enter a valid settlement date (DD/MM/YYYY).")
      return
    }
    if (!draftMonthlyInterestRate.trim() || !Number.isFinite(rate) || rate < 0) {
      setSettlementDateError("Enter a valid monthly interest rate (0 or greater).")
      return
    }
    if (draftInterestThroughStr.trim() && !through) {
      setSettlementDateError("Enter a valid interest end date (DD/MM/YYYY).")
      return
    }
    if (through && through < settlement) {
      setSettlementDateError("Interest end date must be on or after the settlement date.")
      return
    }
    if (hasPaymentDetails && (!paymentDate || !Number.isFinite(paymentAmount) || paymentAmount <= 0)) {
      setSettlementDateError("Enter both a valid payment date and a positive amount.")
      return
    }
    if (hasPaymentDetails && (!through || !paymentDate || paymentDate <= settlement || paymentDate > through)) {
      setSettlementDateError("The payment date must be after settlement and on or before the interest end date.")
      return
    }
    if (draftInsurancePaid && parsedInsuranceEntries.length === 0) {
      setSettlementDateError("Add at least one insurance payment or switch insurance off.")
      return
    }
    if (draftInsurancePaid && parsedInsuranceEntries.some((entry) =>
      !entry.date || !Number.isFinite(entry.amount) || entry.amount <= 0 ||
      (entry.chargeInterest && (!Number.isFinite(entry.interestRate) || entry.interestRate < 0))
    )) {
      setSettlementDateError("Enter a valid date and positive amount for each insurance payment, and a valid rate where interest applies.")
      return
    }
    if (draftInsurancePaid && parsedInsuranceEntries.some((entry) =>
      entry.chargeInterest && (!through || !entry.date || entry.date > through)
    )) {
      setSettlementDateError("Set an interest-through date on or after each insurance payment that carries interest.")
      return
    }
    if (draftInsurancePaid && through && parsedInsuranceEntries.some((entry) =>
      !entry.date || entry.date > through
    )) {
      setSettlementDateError("Insurance payment dates must be on or before the interest-through date.")
      return
    }

    const settlementIso = format(settlement, "yyyy-MM-dd")
    setSettlementStr(format(settlement, "dd/MM/yyyy"))
    setSettlementDate(settlementIso)
    setInterestThroughDate(through ? format(through, "yyyy-MM-dd") : "")
    setMonthlyInterestRate(rate)
    setExtraPayment(
      hasPaymentDetails && paymentDate
        ? { date: format(paymentDate, "yyyy-MM-dd"), amount: paymentAmount }
        : null
    )
    setInsurancePaid(draftInsurancePaid)
    setInsuranceEntries(draftInsurancePaid
      ? parsedInsuranceEntries.map((entry) => ({
        id: entry.id,
        paidDate: format(entry.date!, "yyyy-MM-dd"),
        amount: entry.amount,
        chargeInterest: entry.chargeInterest,
        interestRate: entry.interestRate,
      }))
      : [])
    setSettlementDialogOpen(false)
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
  const agreementDay = formatDayOrdinal(client.agreement_date)
  const totalInterest = (client.loan_amount * client.interest_rate / 100) * client.num_installments
  const regularSettlementAmount = Math.max(0, totalPending) + totalPenalty
  const earlySettlement = calculateEarlySettlement(
    client,
    schedule,
    debouncedSettlementDate
  )
  const receivedAtSettlement = clientPayments
    .filter((payment) => payment.received_date <= debouncedSettlementDate)
    .reduce((sum, payment) => sum + payment.received_amount, 0)
  const settlementPrincipal = Math.max(0, totalPayable - receivedAtSettlement)
  const interestPayments = extraPayment
    ? [...clientPayments, {
      received_date: extraPayment.date,
      received_amount: extraPayment.amount,
      source: "manual" as const,
    }]
    : clientPayments
  const settlementInterest = interestThroughDate >= debouncedSettlementDate
    ? calculateSettlementInterest(
      settlementPrincipal,
      interestPayments,
      debouncedSettlementDate,
      interestThroughDate,
      monthlyInterestRate
    )
    : { periods: [], payments: [], outstandingBalance: settlementPrincipal }
  const additionalInterest = settlementInterest.periods.reduce(
    (sum, period) => sum + period.interest,
    0
  )
  const manualPaymentApplied = settlementInterest.payments.find(
    (payment) => payment.source === "manual"
  )?.appliedAmount ?? 0
  const settlementInterestTimeline = [
    ...settlementInterest.periods.map((period, index) => ({
      kind: "interest" as const,
      sortDate: period.endDate,
      period,
      index,
    })),
    ...settlementInterest.payments.map((payment, index) => ({
      kind: "payment" as const,
      sortDate: payment.date,
      payment,
      index,
    })),
  ].sort((a, b) =>
    a.sortDate.localeCompare(b.sortDate) ||
    (a.kind === b.kind ? 0 : a.kind === "payment" ? -1 : 1)
  )
  const calculatedInsurance = insurancePaid
    ? insuranceEntries.map((entry) => {
      const periods = entry.chargeInterest && interestThroughDate > entry.paidDate
        ? calculateSettlementInterest(
          entry.amount,
          [],
          entry.paidDate,
          interestThroughDate,
          entry.interestRate
        ).periods
        : []
      return {
        ...entry,
        interestPeriods: periods,
        interestAmount: periods.reduce((sum, period) => sum + period.interest, 0),
      }
    })
    : []
  const insurancePrincipalTotal = calculatedInsurance.reduce((sum, entry) => sum + entry.amount, 0)
  const insuranceInterestTotal = calculatedInsurance.reduce((sum, entry) => sum + entry.interestAmount, 0)
  const settlementAmount = Math.max(
    0,
    (earlySettlement?.total ?? regularSettlementAmount) - manualPaymentApplied
  ) + additionalInterest + insurancePrincipalTotal + insuranceInterestTotal

  const openPaymentModal = (instNo: number) => {
    setSelectedInstNo(instNo)
    setPaymentModalOpen(true)
  }

  return (
    <div className="flex flex-col h-full print:block">
      {/* ===== SCREEN HEADER (hidden on print) ===== */}
      <div className="px-4 md:px-6 py-4 border-b border-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 print:hidden">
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

        <div className="flex flex-wrap gap-2 w-full md:w-auto mt-2 md:mt-0">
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
      <div className="px-4 md:px-6 py-3 bg-muted/30 border-b border-border flex flex-wrap items-center gap-2 md:gap-4 print:hidden">
        <span className="text-sm font-medium">Settlement Date:</span>
        <Button variant="outline" size="sm" onClick={openSettlementDialog}>
          <CalendarDays className="mr-2 size-4" />
          {settlementStr}
        </Button>
        {interestThroughDate && (
          <span className="text-xs text-muted-foreground">
            Interest through {format(parseISO(interestThroughDate), "dd/MM/yyyy")}
          </span>
        )}
      </div>

      <Dialog open={settlementDialogOpen} onOpenChange={setSettlementDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Settlement dates</DialogTitle>
            <DialogDescription>
              Add an end date and monthly rate to calculate simple interest on the unpaid balance. Interest starts the day after settlement and is grouped by financial year.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="settlement-date">Settlement date</Label>
              <Input
                id="settlement-date"
                value={draftSettlementStr}
                onChange={(event) => setDraftSettlementStr(formatAsDateInput(event.target.value))}
                placeholder="DD/MM/YYYY"
                aria-invalid={!!settlementDateError}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="interest-through-date">Interest through (optional)</Label>
                <Input
                  id="interest-through-date"
                  value={draftInterestThroughStr}
                  onChange={(event) => setDraftInterestThroughStr(formatAsDateInput(event.target.value))}
                  placeholder="DD/MM/YYYY"
                  aria-invalid={!!settlementDateError}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="monthly-interest-rate">Interest rate (% per month)</Label>
                <Input
                  id="monthly-interest-rate"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draftMonthlyInterestRate}
                  onChange={(event) => setDraftMonthlyInterestRate(event.target.value)}
                  placeholder="3"
                  aria-invalid={!!settlementDateError}
                />
              </div>
            </div>
            <div className="grid gap-2 border-t border-border pt-4">
              <div>
                <Label htmlFor="post-settlement-payment-date">Payment after settlement (optional)</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Enter a payment here only if it is not already in the ledger.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="post-settlement-payment-date"
                  value={draftPaymentDateStr}
                  onChange={(event) => setDraftPaymentDateStr(formatAsDateInput(event.target.value))}
                  placeholder="Payment date"
                  aria-label="Payment date (DD/MM/YYYY)"
                  aria-invalid={!!settlementDateError}
                />
                <Input
                  id="post-settlement-payment-amount"
                  type="text"
                  inputMode="numeric"
                  value={draftPaymentAmount}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "")
                    setDraftPaymentAmount(digits ? new Intl.NumberFormat("en-IN").format(Number(digits)) : "")
                  }}
                  placeholder="Amount (₹)"
                  aria-label="Payment amount in rupees"
                  aria-invalid={!!settlementDateError}
                />
              </div>
            </div>
            <div className="grid gap-3 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="financer-paid-insurance"
                  checked={draftInsurancePaid}
                  onCheckedChange={(checked) => setDraftInsurancePaid(checked === true)}
                />
                <Label htmlFor="financer-paid-insurance">Financer has paid insurance</Label>
              </div>
              {draftInsurancePaid && (
                <div className="grid gap-3">
                  {draftInsuranceEntries.map((entry, index) => (
                    <div key={entry.id} className="grid gap-3 rounded-md border border-border p-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium">Insurance payment {index + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove insurance payment ${index + 1}`}
                          title="Remove insurance payment"
                          onClick={() => setDraftInsuranceEntries((entries) => entries.filter((item) => item.id !== entry.id))}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-2">
                          <Label htmlFor={`insurance-date-${entry.id}`}>Date paid</Label>
                          <Input
                            id={`insurance-date-${entry.id}`}
                            value={entry.paidDate}
                            onChange={(event) => setDraftInsuranceEntries((entries) => entries.map((item) => item.id === entry.id ? { ...item, paidDate: formatAsDateInput(event.target.value) } : item))}
                            placeholder="DD/MM/YYYY"
                            aria-invalid={!!settlementDateError}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor={`insurance-amount-${entry.id}`}>Insurance amount (₹)</Label>
                          <Input
                            id={`insurance-amount-${entry.id}`}
                            inputMode="numeric"
                            value={entry.amount}
                            onChange={(event) => {
                              const digits = event.target.value.replace(/\D/g, "")
                              const amount = digits ? new Intl.NumberFormat("en-IN").format(Number(digits)) : ""
                              setDraftInsuranceEntries((entries) => entries.map((item) => item.id === entry.id ? { ...item, amount } : item))
                            }}
                            placeholder="0"
                            aria-invalid={!!settlementDateError}
                          />
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-[1fr_10rem] sm:items-center">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id={`insurance-interest-${entry.id}`}
                            checked={entry.chargeInterest}
                            onCheckedChange={(checked) => setDraftInsuranceEntries((entries) => entries.map((item) => item.id === entry.id ? { ...item, chargeInterest: checked === true } : item))}
                          />
                          <Label htmlFor={`insurance-interest-${entry.id}`}>Charge interest on this amount</Label>
                        </div>
                        {entry.chargeInterest && (
                          <div className="grid gap-2">
                            <Label htmlFor={`insurance-rate-${entry.id}`}>Rate (% per month)</Label>
                            <Input
                              id={`insurance-rate-${entry.id}`}
                              type="number"
                              min="0"
                              step="0.01"
                              value={entry.interestRate}
                              onChange={(event) => setDraftInsuranceEntries((entries) => entries.map((item) => item.id === entry.id ? { ...item, interestRate: event.target.value } : item))}
                              aria-invalid={!!settlementDateError}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="justify-self-start"
                    onClick={() => setDraftInsuranceEntries((entries) => [...entries, {
                      id: crypto.randomUUID(),
                      paidDate: "",
                      amount: "",
                      chargeInterest: false,
                      interestRate: "3",
                    }])}
                  >
                    <Plus className="mr-2 size-4" />
                    Add insurance payment
                  </Button>
                </div>
              )}
            </div>
            {settlementDateError && (
              <p className="text-sm text-destructive" role="alert">{settlementDateError}</p>
            )}
            {draftSettlementStr && draftInterestThroughStr && draftMonthlyInterestRate && (
              <p className="text-xs text-muted-foreground">
                Rate: {draftMonthlyInterestRate}% per month. Interest is not compounded.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettlementDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={applySettlementDates}>Apply dates</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                        <span>Settlement Statement as on</span>
                        <strong>{settlementStr}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="print-details-grid">
                    <div className="print-detail-panel print-detail-panel-client">
                      <h2>Client Details</h2>
                      <div className="print-field">
                        <span>Name</span>
                        <strong className="print-wrap">{displayName}</strong>
                      </div>
                      <div className="print-field">
                        <span>Agreement Date</span>
                        <strong>{formatDate(client.agreement_date)}</strong>
                      </div>

                      <div className="print-field">
                        <span>Vehicle Reg No.</span>
                        <strong>{client.vehicle_no}</strong>
                      </div>
                      <div className="print-field">
                        <span>Due Date</span>
                        <strong>{agreementDay} of every month</strong>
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
        <div className="border-t-2 border-border px-4 md:px-6 py-6 bg-card print:bg-white print:border-t print:border-black print-settlement">
          <div className="print-settlement-heading">
            <h3 className="text-sm font-bold mb-4 text-foreground print:text-black">SETTLEMENT CALCULATION</h3>
            <span className="hidden print:inline">As of {settlementStr}</span>
          </div>

          {/* ── SCREEN layout (hidden on print) ── */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 print:hidden">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Loan Amount</div>
              <div className="text-lg font-bold">{formatCurrency(client.loan_amount)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Advance Interest</div>
              <div className="text-lg font-bold text-amber-600">{formatCurrency(totalInterest)}</div>
            </div>




          </div>

          {/* ── PRINT layout (hidden on screen) — clean ledger-style breakdown ── */}
          <table className="hidden print:table print-settlement-ledger">
            <colgroup>
              <col style={{ width: "5%" }} />
              <col style={{ width: "55%" }} />
              <col style={{ width: "40%" }} />
            </colgroup>
            <tbody>

              <tr className="print-ledger-subtotal-row">
                <td className="print-ledger-sign"></td>
                <td className="print-ledger-label">Installment Balance Outstanding</td>
                <td className="print-ledger-value">{formatCurrency(Math.max(0, totalPending - manualPaymentApplied))}</td>
              </tr>
              {calculatedInsurance.map((entry) => (
                <Fragment key={entry.id}>
                  <tr>
                    <td className="print-ledger-sign">+</td>
                    <td className="print-ledger-label">
                      Insurance paid by financer on {format(parseISO(entry.paidDate), "dd/MM/yyyy")}
                    </td>
                    <td className="print-ledger-value">{formatCurrency(entry.amount)}</td>
                  </tr>
                  {entry.interestPeriods.map((period) => (
                    <tr key={`${entry.id}-${period.startDate}-${period.endDate}`}>
                      <td className="print-ledger-sign">+</td>
                      <td className="print-ledger-label">
                        Insurance interest from {format(parseISO(period.startDate), "dd/MM/yyyy")} to {format(parseISO(period.endDate), "dd/MM/yyyy")}
                      </td>
                      <td className="print-ledger-value">{formatCurrency(period.interest)}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
              {totalPenalty > 0 && (
                <tr>
                  <td className="print-ledger-sign"></td>
                  <td className="print-ledger-label">AFC Due</td>
                  <td className="print-ledger-value">{formatCurrency(totalPenalty)}</td>
                </tr>
              )}
              {additionalInterest > 0 && (
                <tr>
                  <td className="print-ledger-sign"></td>
                  <td className="print-ledger-label">
                    Post-settlement interest ({monthlyInterestRate}% monthly, through {format(parseISO(interestThroughDate), "dd/MM/yyyy")})
                  </td>
                  <td className="print-ledger-value">{formatCurrency(additionalInterest)}</td>
                </tr>
              )}
              <tr className="print-ledger-total-row">
                <td className="print-ledger-sign"></td>
                <td className="print-ledger-label">Total Amount</td>
                <td className="print-ledger-value">{formatCurrency(settlementAmount)}</td>
              </tr>
            </tbody>
          </table>

          {interestThroughDate && settlementInterest.periods.length > 0 && (
            <section className="mt-4 border-t border-border pt-3 print:border-black">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-bold">POST-SETTLEMENT INTEREST</h4>
              </div>
              <p className="mt-1 text-xs text-muted-foreground print:text-black">
                Opening balance {formatCurrency(settlementPrincipal)} from {format(parseISO(debouncedSettlementDate), "dd/MM/yyyy")} through {format(parseISO(interestThroughDate), "dd/MM/yyyy")}
              </p>
              <div className="mt-2 divide-y divide-border print:divide-black">
                {settlementInterestTimeline.map((entry) => entry.kind === "interest" ? (
                  <div key={`interest-${entry.period.startDate}-${entry.period.endDate}`} className="flex justify-between gap-4 py-1.5 text-sm">
                    <span>
                      Additional Hire Charges from {format(parseISO(entry.period.startDate), "dd/MM/yyyy")} to {format(parseISO(entry.period.endDate), "dd/MM/yyyy")}
                    </span>
                    <span className="font-medium">{formatCurrency(entry.period.interest)}</span>
                  </div>
                ) : (
                  <div key={`payment-${entry.payment.date}-${entry.index}`} className="flex w-full items-center justify-between gap-2 whitespace-nowrap py-2 text-xs font-bold sm:text-sm">
                    <span className="min-w-0 whitespace-nowrap text-left">
                      (Less) Amount Received on {format(parseISO(entry.payment.date), "dd/MM/yyyy")}
                    </span>
                    <span className="shrink-0 text-right tabular-nums">-{formatCurrency(entry.payment.appliedAmount)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between gap-4 border-t border-border pt-2 text-sm font-bold print:border-black">
                <span>Additional interest</span>
                <span>{formatCurrency(additionalInterest)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground print:text-black">
                Closing principal balance {formatCurrency(settlementInterest.outstandingBalance)}
              </p>
            </section>
          )}

          {calculatedInsurance.length > 0 && (
            <section className="mt-4 border-t border-border pt-3 print:hidden">
              <h4 className="text-sm font-bold">INSURANCE PAID BY FINANCER</h4>
              <div className="mt-2 divide-y divide-border">
                {calculatedInsurance.map((entry) => (
                  <Fragment key={entry.id}>
                    <div className="flex justify-between gap-4 py-1.5 text-sm">
                      <span>(Add) Insurance paid on {format(parseISO(entry.paidDate), "dd/MM/yyyy")}</span>
                      <span className="font-medium">{formatCurrency(entry.amount)}</span>
                    </div>
                    {entry.interestPeriods.map((period) => (
                      <div key={`${entry.id}-${period.startDate}-${period.endDate}`} className="flex justify-between gap-4 py-1.5 text-sm text-muted-foreground">
                        <span>
                          Insurance interest from {format(parseISO(period.startDate), "dd/MM/yyyy")} to {format(parseISO(period.endDate), "dd/MM/yyyy")}
                        </span>
                        <span className="font-medium">{formatCurrency(period.interest)}</span>
                      </div>
                    ))}
                  </Fragment>
                ))}
              </div>
              {insuranceInterestTotal > 0 && (
                <div className="mt-2 flex justify-between gap-4 border-t border-border pt-2 text-sm font-bold">
                  <span>Total insurance interest</span>
                  <span>{formatCurrency(insuranceInterestTotal)}</span>
                </div>
              )}
            </section>
          )}

          {/* Early settlement breakup (screen + print) */}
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

              <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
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
        </div>
      )}

      {/* Footer totals - Compact version (hidden on print) */}
      {schedule.length > 0 && (
        <div className="border-t border-border px-4 md:px-6 py-3 flex items-center gap-4 md:gap-6 text-sm bg-muted/30 flex-wrap print:hidden">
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
