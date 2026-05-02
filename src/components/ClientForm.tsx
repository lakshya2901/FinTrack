import { useMemo, useState, useEffect } from "react"
import { format, parse, isValid } from "date-fns"
import { Save, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useFinanceStore } from "@/store/financeStore"
import { COMPANIES, PREFIXES, RELATION_TYPES, type Company, type Client } from "@/types/finance"
import {
  calcTotalPayable,
  calculateEarlySettlement,
  formatCurrency,
  formatAsDateInput,
  generateSchedule,
} from "@/lib/calculations"

interface ClientFormProps {
  editClient?: Client
  onSuccess?: () => void
  onCancel?: () => void
}

export function ClientForm({ editClient, onSuccess, onCancel }: ClientFormProps) {
  const {
    addClient,
    editClient: updateClient,
    payments,
    setActiveView,
  } = useFinanceStore()

  const [company, setCompany] = useState<Company>(
    editClient?.company ?? "Gandhar Investment"
  )
  const [prefix, setPrefix] = useState(editClient?.prefix ?? "")
  const [clientName, setClientName] = useState(editClient?.client_name ?? "")
  const [relationType, setRelationType] = useState(editClient?.relation_type ?? "")
  const [relationName, setRelationName] = useState(editClient?.relation_name ?? "")
  const [rcEndorsed, setRcEndorsed] = useState(editClient?.rc_endorsed ?? false)
  const [installmentStartsFromAgreementDate, setInstallmentStartsFromAgreementDate] = useState(
    editClient?.installment_starts_from_agreement_date ?? false
  )
  const [agreementCode, setAgreementCode] = useState(editClient?.agreement_code ?? "")
  const [vehicleNo, setVehicleNo] = useState(editClient?.vehicle_no ?? "")
  const [agreementDateStr, setAgreementDateStr] = useState(
    editClient ? format(new Date(editClient.agreement_date), "dd/MM/yyyy") : ""
  )
  const [mobileNumber, setMobileNumber] = useState(editClient?.mobile_number ?? "")
  const [address, setAddress] = useState(editClient?.address ?? "")
  const [loanAmount, setLoanAmount] = useState(
    editClient?.loan_amount
      ? new Intl.NumberFormat("en-IN").format(editClient.loan_amount)
      : ""
  )
  const [interestRate, setInterestRate] = useState(
    editClient?.interest_rate?.toString() ?? ""
  )
  const [earlySettlementEnabled, setEarlySettlementEnabled] = useState(
    editClient?.early_settlement_enabled ?? false
  )
  const [earlySettlementInterestInstallments, setEarlySettlementInterestInstallments] = useState(
    editClient?.early_settlement_interest_installments?.toString() ?? "7"
  )
  const [principalInstallmentAmount, setPrincipalInstallmentAmount] = useState(
    editClient?.principal_installment_amount
      ? new Intl.NumberFormat("en-IN").format(editClient.principal_installment_amount)
      : ""
  )
  const [installmentAmount, setInstallmentAmount] = useState(
    editClient?.installment_amount
      ? new Intl.NumberFormat("en-IN").format(editClient.installment_amount)
      : ""
  )
  const [numInstallments, setNumInstallments] = useState(
    editClient?.num_installments?.toString() ?? ""
  )
  const [saving, setSaving] = useState(false)
  const [earlySettlementWarningOpen, setEarlySettlementWarningOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // ─── Auto-save Draft ─────────────────────────────────────────
  useEffect(() => {
    if (editClient) return // Don't auto-save when editing existing records

    const draft = localStorage.getItem("client_form_draft")
    if (draft) {
      try {
        const data = JSON.parse(draft)
        setCompany(data.company || "Gandhar Investment")
        setPrefix(data.prefix || "")
        setClientName(data.client_name || "")
        setRelationType(data.relation_type || "")
        setRelationName(data.relation_name || "")
        setRcEndorsed(!!data.rc_endorsed)
        setInstallmentStartsFromAgreementDate(!!data.installment_starts_from_agreement_date)
        setAgreementCode(data.agreement_code || "")
        setVehicleNo(data.vehicle_no || "")
        setAgreementDateStr(data.agreement_date || "")
        setMobileNumber(data.mobile_number || "")
        setAddress(data.address || "")
        setLoanAmount(data.loan_amount || "")
        setInterestRate(data.interest_rate || "")
        setEarlySettlementEnabled(!!data.early_settlement_enabled)
        setEarlySettlementInterestInstallments(data.early_settlement_interest_installments || "7")
        setPrincipalInstallmentAmount(data.principal_installment_amount || "")
        setInstallmentAmount(data.installment_amount || "")
        setNumInstallments(data.num_installments || "")
      } catch (e) {
        console.error("Failed to load draft", e)
      }
    }
  }, [editClient])

  useEffect(() => {
    if (editClient) return

    const timer = setTimeout(() => {
      const data = {
        company, prefix, client_name: clientName, relation_type: relationType,
        relation_name: relationName, rc_endorsed: rcEndorsed,
        installment_starts_from_agreement_date: installmentStartsFromAgreementDate,
        agreement_code: agreementCode, vehicle_no: vehicleNo, agreement_date: agreementDateStr,
        mobile_number: mobileNumber, address: address, loan_amount: loanAmount,
        interest_rate: interestRate, early_settlement_enabled: earlySettlementEnabled,
        early_settlement_interest_installments: earlySettlementInterestInstallments,
        principal_installment_amount: principalInstallmentAmount,
        installment_amount: installmentAmount, num_installments: numInstallments
      }
      localStorage.setItem("client_form_draft", JSON.stringify(data))
    }, 1000)

    return () => clearTimeout(timer)
  }, [
    editClient, company, prefix, clientName, relationType, relationName, rcEndorsed,
    installmentStartsFromAgreementDate, agreementCode, vehicleNo, agreementDateStr,
    mobileNumber, address, loanAmount, interestRate, earlySettlementEnabled,
    earlySettlementInterestInstallments, principalInstallmentAmount, installmentAmount, numInstallments
  ])

  const instAmt = parseFloat(installmentAmount.replace(/,/g, "")) || 0
  const numInst = parseInt(numInstallments) || 0
  const loanAmt = parseFloat(loanAmount.replace(/,/g, "")) || 0
  const intRate = parseFloat(interestRate) || 0
  const settlementInterestInst = parseInt(earlySettlementInterestInstallments) || 0
  const totalPayable = calcTotalPayable(instAmt, numInst)
  const defaultPrincipalInstallment = loanAmt > 0 && numInst > 0
    ? Math.round(loanAmt / numInst)
    : 0
  const principalInstAmt = parseFloat(principalInstallmentAmount.replace(/,/g, "")) || defaultPrincipalInstallment
  
  const monthlyInterestAmt = (loanAmt * intRate / 100)
  const totalInterest = monthlyInterestAmt * numInst

  const earlySettlementPreview = useMemo(() => {
    if (!editClient) return null

    const parsedAgreementDate = parse(agreementDateStr, "dd/MM/yyyy", new Date())
    const previewAgreementDate =
      agreementDateStr && isValid(parsedAgreementDate)
        ? format(parsedAgreementDate, "yyyy-MM-dd")
        : editClient.agreement_date

    const previewClient: Client = {
      ...editClient,
      company,
      client_name: clientName.trim() || editClient.client_name,
      rc_endorsed: rcEndorsed,
      agreement_code: agreementCode.trim() || editClient.agreement_code,
      vehicle_no: vehicleNo.trim() || editClient.vehicle_no,
      agreement_date: previewAgreementDate,
      installment_starts_from_agreement_date: installmentStartsFromAgreementDate,
      installment_amount: instAmt || editClient.installment_amount,
      num_installments: numInst || editClient.num_installments,
      prefix,
      relation_type: relationType,
      relation_name: relationName.trim(),
      mobile_number: mobileNumber.trim(),
      address: address.trim(),
      loan_amount: loanAmt,
      interest_rate: intRate,
      early_settlement_enabled: true,
      early_settlement_interest_installments: settlementInterestInst,
      principal_installment_amount: principalInstAmt,
    }

    const today = new Date().toISOString().split("T")[0]
    const schedule = generateSchedule(previewClient, payments[editClient.id] ?? [], today)
    return calculateEarlySettlement(previewClient, schedule, today)
  }, [
    editClient,
    company,
    clientName,
    rcEndorsed,
    agreementCode,
    vehicleNo,
    agreementDateStr,
    installmentStartsFromAgreementDate,
    instAmt,
    numInst,
    prefix,
    relationType,
    relationName,
    mobileNumber,
    address,
    loanAmt,
    intRate,
    settlementInterestInst,
    principalInstAmt,
    payments,
  ])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!clientName.trim()) errs.clientName = "Client name is required"
    if (!agreementCode.trim()) errs.agreementCode = "Agreement code is required"
    if (!vehicleNo.trim()) errs.vehicleNo = "Vehicle number is required"
    if (!agreementDateStr.trim()) {
      errs.agreementDate = "Agreement date is required"
    } else {
      const parsed = parse(agreementDateStr, "dd/MM/yyyy", new Date())
      if (!isValid(parsed)) errs.agreementDate = "Invalid date (DD/MM/YYYY)"
    }
    if (!installmentAmount || instAmt <= 0)
      errs.installmentAmount = "Valid installment amount required"
    if (!numInstallments || numInst < 2)
      errs.numInstallments = "Minimum 2 installments required"
    if (earlySettlementEnabled && settlementInterestInst < 0)
      errs.earlySettlementInterestInstallments = "Cannot be negative"
    if (earlySettlementEnabled && principalInstAmt <= 0)
      errs.principalInstallmentAmount = "Principal amount required"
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
      const values = {
        company,
        prefix,
        client_name: clientName.trim(),
        relation_type: relationType,
        relation_name: relationName.trim(),
        rc_endorsed: rcEndorsed,
        agreement_code: agreementCode.trim(),
        vehicle_no: vehicleNo.trim(),
        agreement_date: format(parse(agreementDateStr, "dd/MM/yyyy", new Date()), "yyyy-MM-dd"),
        installment_starts_from_agreement_date: installmentStartsFromAgreementDate,
        installment_amount: instAmt,
        num_installments: numInst,
        mobile_number: mobileNumber.trim(),
        address: address.trim(),
        loan_amount: loanAmt,
        interest_rate: intRate,
        early_settlement_enabled: earlySettlementEnabled,
        early_settlement_interest_installments: settlementInterestInst,
        principal_installment_amount: principalInstAmt,
      }

      if (editClient) {
        await updateClient(editClient.id, values)
      } else {
        await addClient(values)
      }

      onSuccess?.()
      localStorage.removeItem("client_form_draft") // Clear draft on success
      if (!editClient) setActiveView("clients")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          {editClient ? "Edit Client" : "New Client"}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          {editClient
            ? "Update agreement details"
            : "Register a new loan agreement"}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Company & Agreement</CardTitle>
            <CardDescription>Basic agreement information</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="company">Company</Label>
              <Select value={company} onValueChange={(v) => setCompany(v as Company)}>
                <SelectTrigger id="company">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPANIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="agreementCode">
                Agreement Code{" "}
                {errors.agreementCode && (
                  <span className="text-destructive text-xs">
                    — {errors.agreementCode}
                  </span>
                )}
              </Label>
              <Input
                id="agreementCode"
                value={agreementCode}
                onChange={(e) => setAgreementCode(e.target.value.toUpperCase())}
                placeholder="e.g. GI/2024/001"
                aria-invalid={!!errors.agreementCode}
              />
            </div>

            <div className="grid gap-2">
              <Label>
                Agreement Date{" "}
                {errors.agreementDate && (
                  <span className="text-destructive text-xs">
                    — {errors.agreementDate}
                  </span>
                )}
              </Label>
              <Input
                id="agreementDate"
                value={agreementDateStr}
                onChange={(e) => setAgreementDateStr(formatAsDateInput(e.target.value))}
                placeholder="DD/MM/YYYY"
                aria-invalid={!!errors.agreementDate}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="installmentStartDate" className="text-sm font-medium">
                  Start installments from agreement date
                </Label>
                <p className="text-xs text-muted-foreground">
                  First installment uses the agreement date, then monthly dates after it
                </p>
              </div>
              <Switch
                id="installmentStartDate"
                checked={installmentStartsFromAgreementDate}
                onCheckedChange={setInstallmentStartsFromAgreementDate}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Client Details</CardTitle>
            <CardDescription>Borrower information</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {/* Prefix + Client Name row */}
            <div className="grid gap-2">
              <Label htmlFor="clientName">
                Client Name{" "}
                {errors.clientName && (
                  <span className="text-destructive text-xs">
                    — {errors.clientName}
                  </span>
                )}
              </Label>
              <div className="flex gap-2">
                <Select value={prefix || "__none"} onValueChange={(v) => setPrefix(v === "__none" ? "" : v)}>
                  <SelectTrigger className="w-24 md:w-28 shrink-0" id="prefix">
                    <SelectValue placeholder="Prefix" />
                  </SelectTrigger>
                  <SelectContent>
                    {PREFIXES.map((p) => (
                      <SelectItem key={p || "__none"} value={p || "__none"}>
                        {p || "None"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  id="clientName"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Full name of borrower"
                  aria-invalid={!!errors.clientName}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Relation type + Relation name row */}
            <div className="grid gap-2">
              <Label>Relation (S/O, D/O, W/O, C/O)</Label>
              <div className="flex gap-2">
                <Select value={relationType || "__none"} onValueChange={(v) => setRelationType(v === "__none" ? "" : v)}>
                  <SelectTrigger className="w-24 md:w-28 shrink-0" id="relationType">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    {RELATION_TYPES.map((r) => (
                      <SelectItem key={r || "__none"} value={r || "__none"}>
                        {r || "None"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  id="relationName"
                  value={relationName}
                  onChange={(e) => setRelationName(e.target.value)}
                  placeholder="Father/Husband/Guardian name"
                  className="flex-1"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="mobileNumber">Mobile Number</Label>
              <Input
                id="mobileNumber"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="e.g. 9876543210"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Full address"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="vehicleNo">
                Vehicle No{" "}
                {errors.vehicleNo && (
                  <span className="text-destructive text-xs">
                    — {errors.vehicleNo}
                  </span>
                )}
              </Label>
              <Input
                id="vehicleNo"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                placeholder="e.g. MH12AB1234"
                aria-invalid={!!errors.vehicleNo}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label htmlFor="rcEndorsed" className="text-sm font-medium">
                  RC Endorsed
                </Label>
                <p className="text-xs text-muted-foreground">
                  Registration certificate endorsed
                </p>
              </div>
              <Switch
                id="rcEndorsed"
                checked={rcEndorsed}
                onCheckedChange={setRcEndorsed}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Loan & Installment Setup</CardTitle>
            <CardDescription>
              Installments can follow the standard schedule or start from the agreement date
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="loanAmount">Issued Loan Amount (₹)</Label>
                <Input
                  id="loanAmount"
                  type="text"
                  value={loanAmount}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setLoanAmount(val ? new Intl.NumberFormat("en-IN").format(Number(val)) : "");
                  }}
                  placeholder="0"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="interestRate">Interest Rate (%)</Label>
                <Input
                  id="interestRate"
                  type="number"
                  step="0.01"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="installmentAmount">
                  Installment Amount (₹){" "}
                  {errors.installmentAmount && (
                    <span className="text-destructive text-xs block">
                      {errors.installmentAmount}
                    </span>
                  )}
                </Label>
                <Input
                  id="installmentAmount"
                  type="text"
                  value={installmentAmount}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setInstallmentAmount(val ? new Intl.NumberFormat("en-IN").format(Number(val)) : "");
                  }}
                  placeholder="0"
                  aria-invalid={!!errors.installmentAmount}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="numInstallments">
                  No. of Installments{" "}
                  {errors.numInstallments && (
                    <span className="text-destructive text-xs block">
                      {errors.numInstallments}
                    </span>
                  )}
                </Label>
                <Input
                  id="numInstallments"
                  type="number"
                  value={numInstallments}
                  onChange={(e) => setNumInstallments(e.target.value)}
                  placeholder="12"
                  min={2}
                  aria-invalid={!!errors.numInstallments}
                />
              </div>
            </div>

            {loanAmt > 0 && (
              <div className="rounded-md bg-muted/50 p-3 grid gap-1 mt-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Principal Amount</span>
                  <span>{formatCurrency(loanAmt)}</span>
                </div>
                {intRate > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Interest ({intRate}%)</span>
                    <span>{formatCurrency(monthlyInterestAmt)}</span>
                  </div>
                )}
                {intRate > 0 && numInst > 0 && (
                  <>
                    <Separator className="my-1" />
                    <div className="flex justify-between text-sm font-semibold">
                      <span className="text-muted-foreground">Total Interest</span>
                      <span>{formatCurrency(totalInterest)}</span>
                    </div>
                  </>
                )}
              </div>
            )}

            {instAmt > 0 && numInst >= 2 && (
              <div className="rounded-md bg-muted p-3 grid gap-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Total ({numInst} × ₹{instAmt.toLocaleString("en-IN")})
                  </span>
                  <span>{formatCurrency(instAmt * numInst)}</span>
                </div>
                <Separator className="my-1" />
                <div className="flex justify-between text-sm font-semibold">
                  <span className="text-muted-foreground">
                    Net Payable (from Installments)
                  </span>
                  <span>{formatCurrency(totalPayable)}</span>
                </div>
              </div>
            )}

            <div className="rounded-md border p-3 grid gap-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="earlySettlementEnabled" className="text-sm font-medium">
                    Early settlement calculation
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Calculate full payment using due balance, next full installments, then principal-only future installments
                  </p>
                </div>
                <Switch
                  id="earlySettlementEnabled"
                  checked={earlySettlementEnabled}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setEarlySettlementWarningOpen(true)
                    } else {
                      setEarlySettlementEnabled(false)
                    }
                  }}
                />
              </div>

              {earlySettlementEnabled && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="earlySettlementInterestInstallments">
                      Next full installments/months
                      {errors.earlySettlementInterestInstallments && (
                        <span className="text-destructive text-xs block">
                          {errors.earlySettlementInterestInstallments}
                        </span>
                      )}
                    </Label>
                    <Input
                      id="earlySettlementInterestInstallments"
                      type="number"
                      min={0}
                      step={1}
                      value={earlySettlementInterestInstallments}
                      onChange={(e) => setEarlySettlementInterestInstallments(e.target.value.replace(/\D/g, ""))}
                      placeholder="7"
                    />
                    <p className="text-xs text-muted-foreground">
                      Used in settlement as: Next {settlementInterestInst} full installments
                    </p>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="principalInstallmentAmount">
                      Principal-only amount
                      {errors.principalInstallmentAmount && (
                        <span className="text-destructive text-xs block">
                          {errors.principalInstallmentAmount}
                        </span>
                      )}
                    </Label>
                    <Input
                      id="principalInstallmentAmount"
                      type="text"
                      value={principalInstallmentAmount}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "")
                        setPrincipalInstallmentAmount(
                          val ? new Intl.NumberFormat("en-IN").format(Number(val)) : ""
                        )
                      }}
                      placeholder={defaultPrincipalInstallment ? defaultPrincipalInstallment.toLocaleString("en-IN") : "0"}
                    />
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          {onCancel && (
            <Button variant="outline" onClick={onCancel} disabled={saving}>
              <X className="mr-2 size-4" />
              Cancel
            </Button>
          )}
          <Button onClick={handleSubmit} disabled={saving}>
            <Save className="mr-2 size-4" />
            {saving ? "Saving..." : editClient ? "Update Client" : "Add Client"}
          </Button>
        </div>
      </div>

      <AlertDialog
        open={earlySettlementWarningOpen}
        onOpenChange={setEarlySettlementWarningOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enable early settlement?</AlertDialogTitle>
            <AlertDialogDescription>
              Use this only when the client is seriously planning to settle the full balance. You can turn it off later if the client cannot complete the settlement.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="mb-3 grid gap-2">
              <Label htmlFor="earlySettlementInterestInstallmentsDialog">
                Next full installments/months
              </Label>
              <Input
                id="earlySettlementInterestInstallmentsDialog"
                type="number"
                min={0}
                step={1}
                value={earlySettlementInterestInstallments}
                onChange={(e) => setEarlySettlementInterestInstallments(e.target.value.replace(/\D/g, ""))}
                placeholder="7"
              />
            </div>

            {earlySettlementPreview ? (
              <div className="grid gap-2">
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Due till today</span>
                  <span className="font-medium">
                    {formatCurrency(earlySettlementPreview.due_installments_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">
                    Next {settlementInterestInst} full installments
                  </span>
                  <span className="font-medium">
                    {formatCurrency(earlySettlementPreview.upcoming_full_interest_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Remaining principal-only</span>
                  <span className="font-medium">
                    {formatCurrency(earlySettlementPreview.future_principal_amount)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">AFC due</span>
                  <span className="font-medium">
                    {formatCurrency(earlySettlementPreview.afc_due)}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between gap-4 text-base">
                  <span className="font-semibold">Approx. settlement</span>
                  <span className="font-bold">
                    {formatCurrency(earlySettlementPreview.total)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">
                Save the client once to preview an exact early settlement amount from the ledger.
              </p>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setEarlySettlementEnabled(true)
                setEarlySettlementWarningOpen(false)
              }}
            >
              Enable Early Settlement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
