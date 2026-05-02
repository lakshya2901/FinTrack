import type { Client, ClientFormValues, Payment, PaymentFormValues } from "@/types/finance"

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api"

/**
 * Helper to make API requests with error handling.
 */
async function apiFetch<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_URL}${endpoint}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(error.error || error.message || `API error: ${res.status}`)
  }

  // 204 No Content (e.g. DELETE)
  if (res.status === 204) return undefined as T

  return res.json()
}

// --- Clients ---

export async function fetchClients(): Promise<Client[]> {
  return apiFetch<Client[]>("/clients")
}

export async function createClient(values: ClientFormValues): Promise<Client> {
  return apiFetch<Client>("/clients", {
    method: "POST",
    body: JSON.stringify(values),
  })
}

export async function updateClient(
  id: string,
  values: Partial<ClientFormValues>
): Promise<Client> {
  return apiFetch<Client>(`/clients/${id}`, {
    method: "PUT",
    body: JSON.stringify(values),
  })
}

export async function deleteClient(id: string): Promise<void> {
  await apiFetch<void>(`/clients/${id}`, { method: "DELETE" })
}

// --- Payments ---

export async function fetchPayments(clientId: string): Promise<Payment[]> {
  return apiFetch<Payment[]>(`/clients/${clientId}/payments`)
}

export async function createPayment(
  clientId: string,
  values: PaymentFormValues
): Promise<Payment> {
  return apiFetch<Payment>(`/clients/${clientId}/payments`, {
    method: "POST",
    body: JSON.stringify(values),
  })
}

export async function updatePayment(
  id: string,
  values: Partial<PaymentFormValues>
): Promise<Payment> {
  return apiFetch<Payment>(`/payments/${id}`, {
    method: "PUT",
    body: JSON.stringify(values),
  })
}

export async function deletePayment(id: string): Promise<void> {
  await apiFetch<void>(`/payments/${id}`, { method: "DELETE" })
}

export async function createPaymentsBulk(
  clientId: string,
  payments: PaymentFormValues[]
): Promise<Payment[]> {
  return apiFetch<Payment[]>(`/clients/${clientId}/payments/bulk`, {
    method: "POST",
    body: JSON.stringify({ payments }),
  })
}

export async function replacePaymentsForClient(
  clientId: string,
  payments: PaymentFormValues[]
): Promise<Payment[]> {
  return apiFetch<Payment[]>(`/clients/${clientId}/payments/replace`, {
    method: "PUT",
    body: JSON.stringify({ payments }),
  })
}

export async function fetchAllPayments(): Promise<Payment[]> {
  return apiFetch<Payment[]>("/payments")
}

// --- Settings ---

export async function fetchSetting<T>(key: string): Promise<T | null> {
  const res = await apiFetch<{ key: string; value: T }>("/settings/" + key)
  return res.value
}

export async function updateSetting(key: string, value: any): Promise<void> {
  await apiFetch<void>("/settings", {
    method: "POST",
    body: JSON.stringify({ key, value }),
  })
}
