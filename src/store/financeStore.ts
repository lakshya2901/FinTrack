import { create } from "zustand"
import type { Client, Payment, Company } from "@/types/finance"
import {
  fetchClients,
  createClient,
  updateClient,
  deleteClient,
  fetchPayments,
  fetchAllPayments,
  createPayment,
  createPaymentsBulk,
  replacePaymentsForClient,
  updatePayment,
  deletePayment,
  fetchSetting,
  updateSetting as saveSetting,
} from "@/lib/data"
import type { ClientFormValues, PaymentFormValues } from "@/types/finance"
import { toast } from "sonner"

interface FinanceState {
  clients: Client[]
  payments: Record<string, Payment[]> // keyed by client_id
  selectedClientId: string | null
  activeView: "dashboard" | "clients" | "ledger" | "new-client"
  filterCompany: Company | "All"
  filterSearch: string
  settlementDate: string // ISO date string, defaults to today
  loading: boolean
  error: string | null
  dailyEmailsEnabled: boolean
  dailyEmailsTime: number

  // Internal flags
  _loadingClients: boolean

  // Actions
  loadClients: () => Promise<void>
  loadPayments: (clientId: string) => Promise<void>
  loadAllPayments: () => Promise<void>
  addClient: (values: ClientFormValues) => Promise<Client>
  editClient: (id: string, values: Partial<ClientFormValues>) => Promise<void>
  removeClient: (id: string) => Promise<void>
  addPayment: (clientId: string, values: PaymentFormValues) => Promise<void>
  addPaymentsBulk: (clientId: string, payments: PaymentFormValues[]) => Promise<void>
  replacePaymentsFromImport: (clientId: string, payments: PaymentFormValues[], fileName: string) => Promise<void>
  editPayment: (id: string, clientId: string, values: Partial<PaymentFormValues>) => Promise<void>
  removePayment: (id: string, clientId: string) => Promise<void>
  selectClient: (id: string | null) => void
  setActiveView: (view: FinanceState["activeView"]) => void
  setFilterCompany: (company: Company | "All") => void
  setFilterSearch: (search: string) => void
  setSettlementDate: (date: string) => void
  loadSettings: () => Promise<void>
  toggleDailyEmails: () => Promise<void>
  setDailyEmailsTime: (hour: number) => Promise<void>
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
  clients: [],
  payments: {},
  selectedClientId: null,
  activeView: "dashboard",
  filterCompany: "All",
  filterSearch: "",
  settlementDate: new Date().toISOString().split('T')[0],
  loading: false,
  error: null,
  dailyEmailsEnabled: true,
  dailyEmailsTime: 7,
  _loadingClients: false,

  loadClients: async () => {
    // Request deduplication — prevent concurrent calls
    if (get()._loadingClients) return
    set({ loading: true, error: null, _loadingClients: true })
    try {
      const clients = await fetchClients()
      set({ clients, loading: false, _loadingClients: false })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ error: msg, loading: false, _loadingClients: false })
      toast.error("Failed to load clients", { description: msg })
    }
  },

  loadPayments: async (clientId: string) => {
    set({ loading: true, error: null })
    try {
      const payments = await fetchPayments(clientId)
      set((s) => ({
        payments: { ...s.payments, [clientId]: payments },
        loading: false,
      }))
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ error: msg, loading: false })
      toast.error("Failed to load payments", { description: msg })
    }
  },

  loadAllPayments: async () => {
    set({ loading: true, error: null })
    try {
      const allPayments = await fetchAllPayments()
      const grouped = allPayments.reduce<Record<string, Payment[]>>((acc, payment) => {
        acc[payment.client_id] = [...(acc[payment.client_id] ?? []), payment]
        return acc
      }, {})

      set((s) => ({
        payments: { ...s.payments, ...grouped },
        loading: false,
      }))
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ error: msg, loading: false })
      toast.error("Failed to load payments", { description: msg })
    }
  },

  addClient: async (values) => {
    try {
      const client = await createClient(values)
      set((s) => ({ clients: [client, ...s.clients] }))
      toast.success("Client added", { description: values.client_name })
      return client
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      toast.error("Failed to add client", { description: msg })
      throw e
    }
  },

  editClient: async (id, values) => {
    try {
      const updated = await updateClient(id, values)
      set((s) => ({
        clients: s.clients.map((c) => (c.id === id ? updated : c)),
      }))
      toast.success("Client updated")
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      toast.error("Failed to update client", { description: msg })
      throw e
    }
  },

  removeClient: async (id) => {
    // Optimistic delete
    const previousClients = get().clients
    set((s) => ({
      clients: s.clients.filter((c) => c.id !== id),
      payments: Object.fromEntries(
        Object.entries(s.payments).filter(([k]) => k !== id)
      ),
      selectedClientId: s.selectedClientId === id ? null : s.selectedClientId,
    }))

    try {
      await deleteClient(id)
      toast.success("Client deleted")
    } catch (e) {
      // Rollback on failure
      set({ clients: previousClients })
      const msg = e instanceof Error ? e.message : String(e)
      toast.error("Failed to delete client", { description: msg })
    }
  },

  addPayment: async (clientId, values) => {
    try {
      const payment = await createPayment(clientId, values)
      set((s) => ({
        payments: {
          ...s.payments,
          [clientId]: [...(s.payments[clientId] ?? []), payment],
        },
      }))
      toast.success("Payment recorded", {
        description: `₹${values.received_amount.toLocaleString("en-IN")} for installment #${values.installment_no}`,
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      toast.error("Failed to record payment", { description: msg })
      throw e
    }
  },

  addPaymentsBulk: async (clientId, payments) => {
    set({ loading: true })
    try {
      const newPayments = await createPaymentsBulk(clientId, payments)
      set((s) => ({
        payments: {
          ...s.payments,
          [clientId]: [...(s.payments[clientId] ?? []), ...newPayments],
        },
        loading: false
      }))
      toast.success("Bulk payments imported", {
        description: `${newPayments.length} entries added successfully`
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ loading: false })
      toast.error("Failed to import payments", { description: msg })
      throw e
    }
  },

  replacePaymentsFromImport: async (clientId, payments, fileName) => {
    set({ loading: true })
    try {
      const newPayments = await replacePaymentsForClient(clientId, payments)
      set((s) => ({
        payments: {
          ...s.payments,
          [clientId]: newPayments,
        },
        loading: false,
      }))
      toast.success("Tally import replaced ledger payments", {
        description: `${newPayments.length} entries imported from ${fileName}`,
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      set({ loading: false })
      toast.error("Failed to replace payments", { description: msg })
      throw e
    }
  },

  editPayment: async (id, clientId, values) => {
    try {
      const updated = await updatePayment(id, values)
      set((s) => ({
        payments: {
          ...s.payments,
          [clientId]: (s.payments[clientId] ?? []).map((p) =>
            p.id === id ? updated : p
          ),
        },
      }))
      toast.success("Payment updated")
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      toast.error("Failed to update payment", { description: msg })
      throw e
    }
  },

  removePayment: async (id, clientId) => {
    // Optimistic delete
    const previousPayments = get().payments[clientId] ?? []
    set((s) => ({
      payments: {
        ...s.payments,
        [clientId]: (s.payments[clientId] ?? []).filter((p) => p.id !== id),
      },
    }))

    try {
      await deletePayment(id)
      toast.success("Payment deleted")
    } catch (e) {
      // Rollback on failure
      set((s) => ({
        payments: { ...s.payments, [clientId]: previousPayments },
      }))
      const msg = e instanceof Error ? e.message : String(e)
      toast.error("Failed to delete payment", { description: msg })
    }
  },

  selectClient: (id) => {
    const { loadPayments } = get()
    set({ selectedClientId: id })
    if (id) loadPayments(id)
  },

  setActiveView: (view) => set({ activeView: view }),
  setFilterCompany: (company) => set({ filterCompany: company }),
  setFilterSearch: (search: string) => set({ filterSearch: search }),
  setSettlementDate: (date: string) => set({ settlementDate: date }),

  loadSettings: async () => {
    try {
      const enabled = await fetchSetting<boolean>("daily_emails_enabled")
      const time = await fetchSetting<number>("daily_emails_time")
      if (enabled !== null) set({ dailyEmailsEnabled: enabled })
      if (time !== null) set({ dailyEmailsTime: Number(time) })
    } catch (e) {
      console.error("Failed to load settings", e)
    }
  },

  toggleDailyEmails: async () => {
    const newValue = !get().dailyEmailsEnabled
    // Optimistic update
    set({ dailyEmailsEnabled: newValue })
    try {
      await saveSetting("daily_emails_enabled", newValue)
      toast.success(newValue ? "Daily emails enabled" : "Daily emails disabled")
    } catch (e) {
      // Rollback
      set({ dailyEmailsEnabled: !newValue })
      toast.error("Failed to update email setting")
    }
  },

  setDailyEmailsTime: async (hour: number) => {
    set({ dailyEmailsTime: hour })
    try {
      await saveSetting("daily_emails_time", hour)
      toast.success(`Email schedule set to ${hour % 12 || 12} ${hour >= 12 ? 'PM' : 'AM'} IST`)
    } catch (e) {
      toast.error("Failed to update email time")
    }
  },
}))
