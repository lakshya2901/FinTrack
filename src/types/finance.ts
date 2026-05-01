export type Company = "Gandhar Investment" | "Mahalaxmi Finance"

export const COMPANIES: Company[] = ["Gandhar Investment", "Mahalaxmi Finance"]

export const PREFIXES = ["", "Mr.", "Mrs.", "Ms.", "Smt.", "Shri", "Kumari"] as const
export type Prefix = (typeof PREFIXES)[number]

export const RELATION_TYPES = ["", "S/O", "D/O", "W/O", "C/O"] as const
export type RelationType = (typeof RELATION_TYPES)[number]

export interface Client {
  id: string
  company: Company
  client_name: string
  rc_endorsed: boolean
  agreement_code: string
  vehicle_no: string
  agreement_date: string // ISO date string YYYY-MM-DD
  installment_starts_from_agreement_date: boolean
  installment_amount: number
  num_installments: number
  prefix: string
  relation_type: string
  relation_name: string
  mobile_number: string
  address: string
  loan_amount: number
  interest_rate: number
  early_settlement_enabled: boolean
  early_settlement_interest_installments: number
  principal_installment_amount: number
  created_at?: string
  updated_at?: string
}

export interface Payment {
  id: string
  client_id: string
  installment_no: number
  received_amount: number
  received_date: string // ISO date string YYYY-MM-DD
  created_at?: string
  updated_at?: string
}

export interface InstallmentRow {
  installment_no: number
  due_date: string // 28th of the month
  remittance_date: string // agreement_date + monthly increment
  installment_amount: number
  received_amount: number
  received_date: string | null
  balance_amount: number
  days_delay: number
  afc_recv: number
  interest_payable: number
  payment_id: string | null
  is_partial: boolean
  is_advance?: boolean
}

export interface EarlySettlementSummary {
  due_installments_amount: number
  upcoming_full_interest_amount: number
  future_principal_amount: number
  afc_due: number
  total: number
  due_installments_count: number
  upcoming_full_interest_count: number
  future_principal_count: number
  principal_installment_amount: number
}

export interface ClientFormValues {
  company: Company
  client_name: string
  rc_endorsed: boolean
  agreement_code: string
  vehicle_no: string
  agreement_date: string
  installment_starts_from_agreement_date: boolean
  installment_amount: number
  num_installments: number
  prefix: string
  relation_type: string
  relation_name: string
  mobile_number: string
  address: string
  loan_amount: number
  interest_rate: number
  early_settlement_enabled: boolean
  early_settlement_interest_installments: number
  principal_installment_amount: number
}

export interface PaymentFormValues {
  received_amount: number
  received_date: string
  installment_no: number
}

export interface DashboardSummary {
  total_expected: number
  total_received: number
  total_pending: number
  total_clients: number
  overdue_count: number
  total_penalty: number
}

/**
 * Build the full display name for a client, e.g. "Mr. Ramesh Kumar S/O Suresh Kumar"
 */
export function getClientDisplayName(client: Client): string {
  let name = ""
  if (client.prefix) name += client.prefix + " "
  name += client.client_name
  if (client.relation_type && client.relation_name) {
    name += " " + client.relation_type + " " + client.relation_name
  }
  return name
}
