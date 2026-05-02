import { useRef, useState } from "react"
import { FileUp, Loader2 } from "lucide-react"
import * as XLSX from "xlsx"
import { isValid, parse } from "date-fns"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useFinanceStore } from "@/store/financeStore"
import type { Client, PaymentFormValues } from "@/types/finance"

interface TallyImportProps {
  client: Client
}

type CellValue = string | number | Date | boolean | null | undefined

interface PendingImport {
  fileName: string
  payments: PaymentFormValues[]
}

interface TallyColumns {
  dateIndex: number
  creditIndex: number
  particularsIndex: number
  voucherTypeIndex: number
}

interface SheetCandidate {
  sheetName: string
  rows: CellValue[][]
  headerIndex: number
  validCreditRows: number
}

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
}

function datePartsToIso(year: number, month: number, day: number): string {
  const yyyy = String(year).padStart(4, "0")
  const mm = String(month).padStart(2, "0")
  const dd = String(day).padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
}

function normalizeHeader(value: CellValue): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
}

function findColumnIndex(header: CellValue[], candidates: string[]): number {
  const normalized = Array.from(header, normalizeHeader)

  for (const candidate of candidates) {
    const exactIndex = normalized.indexOf(candidate)
    if (exactIndex !== -1) return exactIndex
  }

  return normalized.findIndex((label) =>
    candidates.some((candidate) => label.includes(candidate))
  )
}

function findHeaderIndex(rows: CellValue[][]): number {
  return rows.findIndex((row) => {
    const dateIndex = findColumnIndex(row, ["date"])
    const creditIndex = findColumnIndex(row, ["credit", "cr", "credit amount"])
    return dateIndex !== -1 && creditIndex !== -1
  })
}

function getColumns(header: CellValue[]): TallyColumns {
  return {
    dateIndex: findColumnIndex(header, ["date"]),
    creditIndex: findColumnIndex(header, ["credit", "cr", "credit amount"]),
    particularsIndex: findColumnIndex(header, ["particulars"]),
    voucherTypeIndex: findColumnIndex(header, ["vch type", "voucher type"]),
  }
}

function chooseImportSheet(workbook: XLSX.WorkBook): SheetCandidate {
  const candidates = workbook.SheetNames.map((sheetName) => {
    const sheet = workbook.Sheets[sheetName]
    const rows = XLSX.utils.sheet_to_json<CellValue[]>(sheet, {
      header: 1,
      raw: true,
      blankrows: false,
    })
    const headerIndex = findHeaderIndex(rows)
    const columns =
      headerIndex === -1
        ? null
        : getColumns(rows[headerIndex] ?? [])
    const validCreditRows = columns
      ? rows
        .slice(headerIndex + 1)
        .filter((row) => {
          if (!isReceiptRow(row, columns)) return false
          return parseAmount(row[columns.creditIndex]) > 0
        }).length
      : 0

    return {
      sheetName,
      rows,
      headerIndex,
      validCreditRows,
    }
  }).filter((candidate) => candidate.headerIndex !== -1 && candidate.validCreditRows > 0)

  if (candidates.length === 0) {
    throw new Error("No rows found with Date and Credit amounts")
  }

  return candidates.sort((a, b) => {
    if (a.headerIndex !== b.headerIndex) {
      return a.headerIndex - b.headerIndex
    }

    if (a.validCreditRows !== b.validCreditRows) {
      return b.validCreditRows - a.validCreditRows
    }

    return workbook.SheetNames.indexOf(a.sheetName) - workbook.SheetNames.indexOf(b.sheetName)
  })[0]
}

function normalizeDateText(value: string): string {
  return value
    .trim()
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
}

function parseMonthNameDate(value: string): string | null {
  const match = normalizeDateText(value).match(/^(\d{1,2})-([a-z]+)-(\d{2}|\d{4})$/i)
  if (!match) return null

  const day = Number(match[1])
  const month = MONTHS[match[2].toLowerCase()]
  const rawYear = Number(match[3])
  const year = rawYear < 100 ? 2000 + rawYear : rawYear

  if (!month || day < 1 || day > 31) return null
  return datePartsToIso(year, month, day)
}

function parseExcelDate(value: CellValue): string | null {
  if (value instanceof Date && isValid(value)) {
    return datePartsToIso(
      value.getFullYear(),
      value.getMonth() + 1,
      value.getDate()
    )
  }

  if (typeof value === "number" && value > 0) {
    const parsed = XLSX.SSF.parse_date_code(value)
    if (!parsed) return null
    return datePartsToIso(parsed.y, parsed.m, parsed.d)
  }

  if (typeof value !== "string") return null

  const trimmed = normalizeDateText(value)
  const monthNameDate = parseMonthNameDate(trimmed)
  if (monthNameDate) return monthNameDate

  const formats = [
    "yyyy-MM-dd",
    "dd-MMM-yy",
    "dd-MMM-yyyy",
    "dd-MMMM-yy",
    "dd-MMMM-yyyy",
    "d-MMM-yy",
    "d-MMM-yyyy",
    "d-MMMM-yy",
    "d-MMMM-yyyy",
    "dd/MM/yyyy",
    "d/M/yyyy",
    "dd-MM-yyyy",
    "d-M-yyyy",
    "dd.MM.yyyy",
    "d.M.yyyy",
  ]
  for (const dateFormat of formats) {
    const parsed = parse(trimmed, dateFormat, new Date())
    if (isValid(parsed)) {
      return datePartsToIso(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate())
    }
  }

  return null
}

function parseAmount(value: CellValue): number {
  if (typeof value === "number") return value > 0 ? value : 0
  if (typeof value !== "string") return 0

  const trimmed = value.trim()
  const isParenthesized = /^\(.*\)$/.test(trimmed)
  const cleaned = trimmed.replace(/,/g, "").replace(/[^\d.-]/g, "")
  const amount = Number(cleaned)
  if (isParenthesized) return 0
  return Number.isFinite(amount) && amount > 0 ? amount : 0
}

function isReceiptRow(row: CellValue[], columns: TallyColumns): boolean {
  const particulars = normalizeHeader(row[columns.particularsIndex])
  const voucherType = normalizeHeader(row[columns.voucherTypeIndex])

  if (columns.particularsIndex !== -1 && particulars !== "by") return false
  if (columns.voucherTypeIndex !== -1 && voucherType !== "receipt") return false

  return true
}

function mergeCreditsByDate(
  credits: Array<{ received_date: string; received_amount: number }>
): Array<{ received_date: string; received_amount: number }> {
  const totalsByDate = new Map<string, number>()

  for (const credit of credits) {
    totalsByDate.set(
      credit.received_date,
      (totalsByDate.get(credit.received_date) ?? 0) + credit.received_amount
    )
  }

  return [...totalsByDate.entries()]
    .map(([received_date, received_amount]) => ({
      received_date,
      received_amount,
    }))
    .sort((a, b) => a.received_date.localeCompare(b.received_date))
}

function makePaymentPlan(
  client: Client,
  existingPayments: PaymentFormValues[],
  credits: Array<{ received_date: string; received_amount: number }>
): PaymentFormValues[] {
  const paidByInstallment = new Map<number, number>()
  const plannedPayments: PaymentFormValues[] = []

  for (const payment of existingPayments) {
    paidByInstallment.set(
      payment.installment_no,
      (paidByInstallment.get(payment.installment_no) ?? 0) + payment.received_amount
    )
  }

  for (const credit of credits) {
    let remainingAmount = credit.received_amount

    while (remainingAmount > 0) {
      let installmentNo = client.num_installments
      let installmentShortfall = 0

      for (let i = 1; i <= client.num_installments; i++) {
        const paid = paidByInstallment.get(i) ?? 0
        const shortfall = Math.max(0, client.installment_amount - paid)

        if (shortfall > 0) {
          installmentNo = i
          installmentShortfall = shortfall
          break
        }
      }

      if (installmentShortfall <= 0) {
        installmentShortfall = remainingAmount
      }

      const receivedAmount = Math.min(remainingAmount, installmentShortfall)
      if (receivedAmount <= 0) {
        break
      }

      paidByInstallment.set(
        installmentNo,
        (paidByInstallment.get(installmentNo) ?? 0) + receivedAmount
      )

      plannedPayments.push({
        installment_no: installmentNo,
        received_amount: receivedAmount,
        received_date: credit.received_date,
      })

      remainingAmount -= receivedAmount
    }
  }

  return plannedPayments
}

export function TallyImport({ client }: TallyImportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const { replacePaymentsFromImport, payments } = useFinanceStore()

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsImporting(true)

    try {
      const workbook = XLSX.read(await file.arrayBuffer(), {
        type: "array",
        cellDates: false,
      })
      const { sheetName, rows, headerIndex } = chooseImportSheet(workbook)

      const header = rows[headerIndex]
      const columns = getColumns(header)
      let lastParsedDate: string | null = null

      const credits = mergeCreditsByDate(rows
        .slice(headerIndex + 1)
        .map((row) => {
          if (!isReceiptRow(row, columns)) return null

          const currentDate = parseExcelDate(row[columns.dateIndex])
          if (currentDate) lastParsedDate = currentDate
          const date = currentDate ?? lastParsedDate
          const amount = parseAmount(row[columns.creditIndex])
          if (!date || amount <= 0) return null

          return {
            received_date: date,
            received_amount: amount,
          }
        })
        .filter((row): row is { received_date: string; received_amount: number } => row !== null))

      if (credits.length === 0) {
        toast.error("No credit payments found in the Tally file")
        return
      }

      const plannedPayments = makePaymentPlan(client, [], credits)
      setPendingImport({
        fileName: workbook.SheetNames.length > 1 ? `${file.name} / ${sheetName}` : file.name,
        payments: plannedPayments,
      })
      toast.info("Tally file ready to import", {
        description: `${plannedPayments.length} credit entries found in ${sheetName}`,
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to parse Excel file"
      toast.error("Tally import failed", { description: message })
    } finally {
      setIsImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const confirmReplace = async () => {
    if (!pendingImport) return

    setIsImporting(true)
    try {
      await replacePaymentsFromImport(
        client.id,
        pendingImport.payments,
        pendingImport.fileName
      )
      setPendingImport(null)
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="print:hidden">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        accept=".xlsx,.xls,.csv"
        className="hidden"
      />
      <Button
        variant="outline"
        size="sm"
        disabled={isImporting}
        onClick={() => fileInputRef.current?.click()}
        title="Import Tally Excel"
      >
        {isImporting ? (
          <Loader2 className="mr-2 size-4 animate-spin" />
        ) : (
          <FileUp className="mr-2 size-4" />
        )}
        Import Tally Excel
      </Button>

      <AlertDialog
        open={pendingImport !== null}
        onOpenChange={(open) => {
          if (!open) setPendingImport(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace payments from import?</AlertDialogTitle>
            <AlertDialogDescription>
              Importing {pendingImport?.fileName} will replace all current payment
              entries for {client.client_name}. This avoids duplicate rows when the
              same Tally Excel is imported again.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">File</span>
              <span className="font-medium text-right">{pendingImport?.fileName}</span>
            </div>
            <div className="mt-1 flex justify-between gap-4">
              <span className="text-muted-foreground">Entries found</span>
              <span className="font-medium">{pendingImport?.payments.length ?? 0}</span>
            </div>
            <div className="mt-1 flex justify-between gap-4">
              <span className="text-muted-foreground">Existing entries</span>
              <span className="font-medium">{payments[client.id]?.length ?? 0}</span>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isImporting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReplace} disabled={isImporting}>
              {isImporting ? "Replacing..." : "Replace & Import"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
