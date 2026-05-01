import { useState } from "react"
import { format, parse, isValid } from "date-fns"
import { Plus } from "lucide-react"
import { formatAsDateInput } from "@/lib/calculations"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { useFinanceStore } from "@/store/financeStore"

interface PaymentFormProps {
  clientId: string
  installmentNo: number
  open: boolean
  onClose: () => void
}

export function PaymentForm({
  clientId,
  installmentNo,
  open,
  onClose,
}: PaymentFormProps) {
  const { addPayment } = useFinanceStore()
  const [amount, setAmount] = useState("")
  const [receivedDateStr, setReceivedDateStr] = useState(format(new Date(), "dd/MM/yyyy"))
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!amount || parseFloat(amount.replace(/,/g, "")) <= 0) errs.amount = "Enter valid amount"
    if (!receivedDateStr.trim()) {
      errs.receivedDate = "Select a date"
    } else {
      const parsed = parse(receivedDateStr, "dd/MM/yyyy", new Date())
      if (!isValid(parsed)) errs.receivedDate = "Invalid date (DD/MM/YYYY)"
    }
    return errs
  }

  const handleSubmit = async () => {
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setSaving(true)
    try {
      await addPayment(clientId, {
        installment_no: installmentNo,
        received_amount: parseFloat(amount.replace(/,/g, "")),
        received_date: format(parse(receivedDateStr, "dd/MM/yyyy", new Date()), "yyyy-MM-dd"),
      })
      setAmount("")
      setReceivedDateStr(format(new Date(), "dd/MM/yyyy"))
      setErrors({})
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Installment #{installmentNo}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="pay-amount">
              Received Amount (₹)
              {errors.amount && (
                <span className="text-destructive text-xs ml-1">
                  — {errors.amount}
                </span>
              )}
            </Label>
            <Input
              id="pay-amount"
              type="text"
              value={amount}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "");
                setAmount(val ? new Intl.NumberFormat("en-IN").format(Number(val)) : "");
              }}
              placeholder="0"
              aria-invalid={!!errors.amount}
              autoFocus
            />
          </div>

          <div className="grid gap-2">
            <Label>
              Received Date
              {errors.receivedDate && (
                <span className="text-destructive text-xs ml-1">
                  — {errors.receivedDate}
                </span>
              )}
            </Label>
            <Input
              id="receivedDate"
              value={receivedDateStr}
              onChange={(e) => setReceivedDateStr(formatAsDateInput(e.target.value))}
              placeholder="DD/MM/YYYY"
              aria-invalid={!!errors.receivedDate}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            <Plus className="mr-2 size-4" />
            {saving ? "Saving..." : "Add Payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
