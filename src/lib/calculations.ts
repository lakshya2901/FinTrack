import {
  addMonths,
  differenceInDays,
  parseISO,
  format,
  setDate,
  isAfter,
} from "date-fns"
import type { Client, Payment, InstallmentRow, EarlySettlementSummary } from "@/types/finance"

export const DUE_DAY = 28

/**
 * Format a raw string of numbers into DD/MM/YYYY
 */
export function formatAsDateInput(value: string): string {
  const digits = value.replace(/\D/g, "")
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`
}

function getInstallmentMonthOffset(installmentNo: number, startsFromAgreementDate = false): number {
  return startsFromAgreementDate ? installmentNo - 1 : installmentNo
}

/**
 * Returns the due date for installment N.
 * Most ledgers use the fixed 28th schedule; selected clients can start from the exact agreement date.
 */
export function getDueDate(
  agreementDate: string,
  installmentNo: number,
  startsFromAgreementDate = false
): Date {
  const base = parseISO(agreementDate)
  const month = addMonths(base, getInstallmentMonthOffset(installmentNo, startsFromAgreementDate))
  if (startsFromAgreementDate) return month
  return setDate(month, DUE_DAY)
}

/**
 * Returns the remittance date = agreement_date + monthly increments.
 */
export function getRemittanceDate(
  agreementDate: string,
  installmentNo: number,
  startsFromAgreementDate = false
): Date {
  const base = parseISO(agreementDate)
  return addMonths(base, getInstallmentMonthOffset(installmentNo, startsFromAgreementDate))
}

/**
 * Calculate days between two dates. Returns 0 if later date is before earlier.
 */
export function calculateDays(laterDate: Date | string, earlierDate: Date | string): number {
  const later = typeof laterDate === 'string' ? parseISO(laterDate) : laterDate
  const earlier = typeof earlierDate === 'string' ? parseISO(earlierDate) : earlierDate

  if (isAfter(later, earlier)) {
    return differenceInDays(later, earlier)
  }
  return 0
}

/**
 * Delay days = max(0, receivedDate - dueDate).
 */
export function calcDelayDays(
  dueDate: Date,
  receivedDate: Date | null
): number {
  if (!receivedDate) return 0
  if (isAfter(receivedDate, dueDate)) {
    return differenceInDays(receivedDate, dueDate)
  }
  return 0
}

/**
 * AFC calculation with rounding.
 * AFC = 0.001 × days × outstanding balance, rounded to nearest integer.
 * If fractional part >= 0.5 → ceiling, else → floor (standard Math.round).
 */
export function calculateAfcDue(
  remittanceDate: string | Date,
  settlementDate: string | Date,
  outstandingAmount: number
): number {
  const days = calculateDays(settlementDate, remittanceDate)
  return Math.round(0.001 * days * outstandingAmount)
}

/**
 * Afc penalty = 0.1% × delay days × amount, rounded.
 */
export function calcAfcRecv(
  delayDays: number,
  amount: number
): number {
  return Math.round(0.001 * delayDays * amount)
}

/**
 * Total payable = amount × n
 */
export function calcTotalPayable(
  installmentAmount: number,
  numInstallments: number
): number {
  return installmentAmount * numInstallments
}

/**
 * Calculate balance remaining after a payment.
 * Prevents negative balance.
 */
export function calculateBalance(
  previousBalance: number,
  receivedAmount: number
): number {
  return Math.max(0, previousBalance - receivedAmount)
}

/**
 * Generate the full installment schedule rows from client + payments.
 *
 * KEY FEATURES:
 * - Overpayment spillover: If payment exceeds installment amount, surplus
 *   carries forward to subsequent installments automatically.
 * - Partial payment AFC: AFC calculated on the UNPAID REMAINDER only.
 *   e.g., installment = 32800, paid = 30000 → AFC on 2800 × 0.001 × days
 * - AFC rounding: All AFC values use Math.round() (≥0.5 → ceil, <0.5 → floor)
 * - Settlement date: All AFC calculations use settlement date for "days" computation.
 */
export function generateSchedule(
  client: Client,
  payments: Payment[],
  settlementDate: string = new Date().toISOString().split('T')[0]
): InstallmentRow[] {
  const {
    agreement_date,
    installment_amount,
    num_installments,
    installment_starts_from_agreement_date,
  } = client

  // Total payable calculation
  const totalPayable = calcTotalPayable(installment_amount, num_installments)

  // Sort payments by installment_no then received_date
  const sortedPayments = [...payments].sort((a, b) => {
    if (a.installment_no !== b.installment_no)
      return a.installment_no - b.installment_no
    return a.received_date.localeCompare(b.received_date)
  })

  // Group payments by installment_no
  const paymentsByInst = new Map<number, Payment[]>()
  for (const p of sortedPayments) {
    const arr = paymentsByInst.get(p.installment_no) ?? []
    arr.push(p)
    paymentsByInst.set(p.installment_no, arr)
  }

  const rows: InstallmentRow[] = []

  // Running balance starts at total payable and decreases with each payment
  let runningBalance = totalPayable

  // Track how much surplus carries over from previous installment overpayments
  let carryForward = 0

  // Generate EXACT num_installments rows
  for (let i = 1; i <= num_installments; i++) {
    const dueDate = getDueDate(
      agreement_date,
      i,
      installment_starts_from_agreement_date
    )
    const remittanceDate = getRemittanceDate(
      agreement_date,
      i,
      installment_starts_from_agreement_date
    )
    const instPayments = paymentsByInst.get(i) ?? []

    // How much is needed for this installment
    let installmentRemaining = installment_amount

    // Apply carry-forward from previous overpayments
    if (carryForward > 0) {
      const applied = Math.min(carryForward, installmentRemaining)
      installmentRemaining -= applied
      runningBalance = calculateBalance(runningBalance, applied)
      carryForward -= applied

      if (installmentRemaining <= 0) {
        // Entire installment was covered by carry-forward
        rows.push({
          installment_no: i,
          due_date: format(dueDate, "yyyy-MM-dd"),
          remittance_date: format(remittanceDate, "yyyy-MM-dd"),
          installment_amount,
          received_amount: applied,
          received_date: null, // covered by spillover, no explicit payment date
          balance_amount: Math.max(0, runningBalance),
          days_delay: 0,
          afc_recv: 0,
          interest_payable: 0,
          payment_id: null,
          is_partial: false,
          is_advance: false,
        })
        continue
      }
    }

    if (instPayments.length === 0 && installmentRemaining === installment_amount) {
      // No payment and no carry-forward applied — fully unpaid
      // Calculate real-time AFC on the full installment amount based on settlement date
      const afcDue = calculateAfcDue(
        format(remittanceDate, "yyyy-MM-dd"),
        settlementDate,
        installment_amount
      )

      rows.push({
        installment_no: i,
        due_date: format(dueDate, "yyyy-MM-dd"),
        remittance_date: format(remittanceDate, "yyyy-MM-dd"),
        installment_amount,
        received_amount: 0,
        received_date: null,
        balance_amount: runningBalance,
        days_delay: calculateDays(settlementDate, format(remittanceDate, "yyyy-MM-dd")),
        afc_recv: afcDue,
        interest_payable: 0,
        payment_id: null,
        is_partial: false,
        is_advance: false,
      })
    } else if (instPayments.length === 0 && installmentRemaining < installment_amount) {
      // Partial carry-forward was applied but no explicit payment; remaining shortfall
      const shortfall = installmentRemaining
      const afcDue = calculateAfcDue(
        format(remittanceDate, "yyyy-MM-dd"),
        settlementDate,
        shortfall
      )

      rows.push({
        installment_no: i,
        due_date: format(dueDate, "yyyy-MM-dd"),
        remittance_date: format(remittanceDate, "yyyy-MM-dd"),
        installment_amount,
        received_amount: installment_amount - installmentRemaining,
        received_date: null,
        balance_amount: runningBalance,
        days_delay: calculateDays(settlementDate, format(remittanceDate, "yyyy-MM-dd")),
        afc_recv: afcDue,
        interest_payable: 0,
        payment_id: null,
        is_partial: shortfall > 0,
        is_advance: false,
      })
    } else {
      // One or more explicit payments for this installment
      instPayments.forEach((pmt, idx) => {
        const receivedDate = parseISO(pmt.received_date)
        const amountApplied = Math.min(pmt.received_amount, installmentRemaining)
        const surplus = pmt.received_amount - amountApplied

        installmentRemaining -= amountApplied
        runningBalance = calculateBalance(runningBalance, amountApplied)

        // AFC: if this payment was delayed, calculate on the amount applied
        const days = calcDelayDays(remittanceDate, receivedDate)
        const afc = calcAfcRecv(days, amountApplied)

        // Add surplus to carry-forward for next installments
        if (surplus > 0) {
          carryForward += surplus
        }

        const isLastPayment = idx === instPayments.length - 1

        rows.push({
          installment_no: i,
          due_date: format(dueDate, "yyyy-MM-dd"),
          remittance_date: format(remittanceDate, "yyyy-MM-dd"),
          installment_amount,
          received_amount: amountApplied,
          received_date: pmt.received_date,
          balance_amount: Math.max(0, runningBalance),
          days_delay: days,
          afc_recv: afc,
          interest_payable: 0,
          payment_id: pmt.id,
          is_partial: isLastPayment && installmentRemaining > 0,
          is_advance: false,
        })
      })

      // If there's still a remaining shortfall after all payments for this installment,
      // calculate AFC on the shortfall based on settlement date
      if (installmentRemaining > 0) {
        const afcShortfall = calculateAfcDue(
          format(remittanceDate, "yyyy-MM-dd"),
          settlementDate,
          installmentRemaining
        )

        rows.push({
          installment_no: i,
          due_date: format(dueDate, "yyyy-MM-dd"),
          remittance_date: format(remittanceDate, "yyyy-MM-dd"),
          installment_amount,
          received_amount: 0,
          received_date: null,
          balance_amount: Math.max(0, runningBalance),
          days_delay: calculateDays(settlementDate, format(remittanceDate, "yyyy-MM-dd")),
          afc_recv: afcShortfall,
          interest_payable: 0,
          payment_id: null,
          is_partial: true,
          is_advance: false,
        })
      }
    }
  }

  return rows
}

export function calculateEarlySettlement(
  client: Client,
  rows: InstallmentRow[],
  settlementDate: string
): EarlySettlementSummary | null {
  if (!client.early_settlement_enabled) return null

  const principalInstallmentAmount =
    client.principal_installment_amount > 0
      ? client.principal_installment_amount
      : client.loan_amount > 0 && client.num_installments > 0
        ? Math.round(client.loan_amount / client.num_installments)
        : 0

  if (principalInstallmentAmount <= 0) return null

  const byInstallment = new Map<
    number,
    {
      remittance_date: string
      installment_amount: number
      received_amount: number
      afc_recv: number
    }
  >()

  for (const row of rows) {
    const current = byInstallment.get(row.installment_no) ?? {
      remittance_date: row.remittance_date,
      installment_amount: row.installment_amount,
      received_amount: 0,
      afc_recv: 0,
    }

    current.received_amount += row.received_amount
    current.afc_recv += row.afc_recv
    byInstallment.set(row.installment_no, current)
  }

  const pendingInstallments = [...byInstallment.entries()]
    .map(([installment_no, item]) => {
      const fullPending = Math.max(0, item.installment_amount - item.received_amount)
      const principalPending = Math.max(0, principalInstallmentAmount - item.received_amount)

      return {
        installment_no,
        ...item,
        fullPending,
        principalPending,
      }
    })
    .filter((item) => item.fullPending > 0)
    .sort((a, b) => a.installment_no - b.installment_no)

  const dueInstallments = pendingInstallments.filter(
    (item) => item.remittance_date <= settlementDate
  )
  const futureInstallments = pendingInstallments.filter(
    (item) => item.remittance_date > settlementDate
  )
  const upcomingFullInterest = futureInstallments.slice(
    0,
    client.early_settlement_interest_installments
  )
  const futurePrincipal = futureInstallments.slice(
    client.early_settlement_interest_installments
  )

  const dueInstallmentsAmount = dueInstallments.reduce(
    (sum, item) => sum + item.fullPending,
    0
  )
  const upcomingFullInterestAmount = upcomingFullInterest.reduce(
    (sum, item) => sum + item.fullPending,
    0
  )
  const futurePrincipalAmount = futurePrincipal.reduce(
    (sum, item) => sum + item.principalPending,
    0
  )
  const afcDue = rows.reduce((sum, row) => sum + row.afc_recv, 0)

  return {
    due_installments_amount: dueInstallmentsAmount,
    upcoming_full_interest_amount: upcomingFullInterestAmount,
    future_principal_amount: futurePrincipalAmount,
    afc_due: afcDue,
    total:
      dueInstallmentsAmount +
      upcomingFullInterestAmount +
      futurePrincipalAmount +
      afcDue,
    due_installments_count: dueInstallments.length,
    upcoming_full_interest_count: upcomingFullInterest.length,
    future_principal_count: futurePrincipal.length,
    principal_installment_amount: principalInstallmentAmount,
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—"
  return format(parseISO(dateStr), "dd/MM/yyyy")
}

export function formatDateCSV(dateStr: string | null): string {
  if (!dateStr) return ""
  // Prefixing with a single space often prevents Excel from forcing it into a tiny Date column
  // Another robust trick is '="15/05/2026"'
  return `="${format(parseISO(dateStr), "dd/MM/yyyy")}"`
}

export function exportToCSV(rows: InstallmentRow[], client: Client, settlementStr: string): void {
  // 1. Client Metadata Rows
  const metadata = [
    [client.company],
    ["Client Name:", client.client_name, "Agreement Code:", client.agreement_code],
    ["Vehicle No:", client.vehicle_no, "Agreement Date:", formatDate(client.agreement_date)],
    ["Mobile:", client.mobile_number || "—", "Address:", `"${client.address || "—"}"`],
    ["Settlement Date:", settlementStr, "RC Endorsed:", client.rc_endorsed ? "Yes" : "No"],
    [""], // Empty row separator
  ]

  const headers = [
    "Inst No",
    "Install Amount",
    "Remittance Date",
    "Received Amount",
    "Received Date",
    "Balance Amount",
    "Days Delay",
    "Afc Recv",
    "Interest Payable",
  ]

  const csvRows = rows.map((r) => [
    r.installment_no,
    r.installment_amount.toFixed(0),
    formatDateCSV(r.remittance_date),
    r.received_amount.toFixed(0),
    formatDateCSV(r.received_date),
    r.balance_amount.toFixed(0),
    r.days_delay,
    r.afc_recv.toFixed(0),
    r.interest_payable.toFixed(0),
  ])

  const content = [...metadata.map(r => r.join(",")), headers.join(","), ...csvRows.map(r => r.join(","))]
    .join("\n")

  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${client.client_name.replace(/\s+/g, "_")}_schedule.csv`
  a.click()
  URL.revokeObjectURL(url)
}
