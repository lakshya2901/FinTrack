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

function datePartsToIso(year: number, month: number, day: number): string {
  const yyyy = String(year).padStart(4, "0")
  const mm = String(month).padStart(2, "0")
  const dd = String(day).padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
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

  const trimmed = value.trim()
  const formats = ["dd-MMM-yy", "dd-MMM-yyyy", "d-MMM-yy", "d-MMM-yyyy", "dd/MM/yyyy", "d/M/yyyy"]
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

  const cleaned = value.replace(/,/g, "").replace(/[^\d.-]/g, "")
  const amount = Number(cleaned)
  return Number.isFinite(amount) && amount > 0 ? amount : 0
}

function makePaymentPlan(
  client: Client,
  existingPayments: PaymentFormValues[],
  credits: Array<{ received_date: string; received_amount: number }>
): PaymentFormValues[] {
  const paidByInstallment = new Map<number, number>()

  for (const payment of existingPayments) {
    paidByInstallment.set(
      payment.installment_no,
      (paidByInstallment.get(payment.installment_no) ?? 0) + payment.received_amount
    )
  }

  return credits.map((credit) => {
    let installmentNo = client.num_installments

    for (let i = 1; i <= client.num_installments; i++) {
      const paid = paidByInstallment.get(i) ?? 0
      if (paid < client.installment_amount) {
        installmentNo = i
        break
      }
    }

    paidByInstallment.set(
      installmentNo,
      (paidByInstallment.get(installmentNo) ?? 0) + credit.received_amount
    )

    return {
      installment_no: installmentNo,
      received_amount: credit.received_amount,
      received_date: credit.received_date,
    }
  })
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
      const firstSheetName = workbook.SheetNames[0]
      if (!firstSheetName) throw new Error("No sheet found")

      const sheet = workbook.Sheets[firstSheetName]
      const rows = XLSX.utils.sheet_to_json<CellValue[]>(sheet, {
        header: 1,
        raw: true,
        blankrows: false,
      })

      const headerIndex = rows.findIndex((row) => {
        const labels = row.map((cell) => String(cell ?? "").trim().toLowerCase())
        return labels.includes("date") && labels.includes("credit")
      })

      if (headerIndex === -1) {
        toast.error("No Tally Date/Credit columns found")
        return
      }

      const header = rows[headerIndex].map((cell) => String(cell ?? "").trim().toLowerCase())
      const dateIndex = header.indexOf("date")
      const creditIndex = header.indexOf("credit")

      const credits = rows
        .slice(headerIndex + 1)
        .map((row) => {
          const date = parseExcelDate(row[dateIndex])
          const amount = parseAmount(row[creditIndex])
          if (!date || amount <= 0) return null

          return {
            received_date: date,
            received_amount: amount,
          }
        })
        .filter((row): row is { received_date: string; received_amount: number } => row !== null)
        .sort((a, b) => a.received_date.localeCompare(b.received_date))

      if (credits.length === 0) {
        toast.error("No credit payments found in the Tally file")
        return
      }

      const plannedPayments = makePaymentPlan(client, [], credits)
      setPendingImport({
        fileName: file.name,
        payments: plannedPayments,
      })
      toast.info("Tally file ready to import", {
        description: `${plannedPayments.length} credit entries found in ${file.name}`,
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
