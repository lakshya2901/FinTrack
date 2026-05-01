import { z } from "zod";

const VALID_COMPANIES = ["Gandhar Investment", "Mahalaxmi Finance"] as const;

export const createClientSchema = z.object({
  company: z.enum(VALID_COMPANIES, {
    errorMap: () => ({ message: "Company must be 'Gandhar Investment' or 'Mahalaxmi Finance'" }),
  }),
  client_name: z
    .string()
    .min(1, "Client name is required")
    .max(200, "Client name too long")
    .trim(),
  rc_endorsed: z.boolean().default(false),
  agreement_code: z
    .string()
    .min(1, "Agreement code is required")
    .max(50, "Agreement code too long")
    .trim(),
  vehicle_no: z
    .string()
    .min(1, "Vehicle number is required")
    .max(20, "Vehicle number too long")
    .trim(),
  agreement_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD format"),
  installment_starts_from_agreement_date: z.boolean().default(false),
  installment_amount: z
    .number()
    .positive("Installment amount must be positive")
    .max(99999999.99, "Amount too large"),
  num_installments: z
    .number()
    .int("Must be a whole number")
    .min(2, "Minimum 2 installments")
    .max(360, "Maximum 360 installments"),
  prefix: z
    .string()
    .max(20, "Prefix too long")
    .trim()
    .default(""),
  relation_type: z
    .string()
    .max(10, "Relation type too long")
    .trim()
    .default(""),
  relation_name: z
    .string()
    .max(200, "Relation name too long")
    .trim()
    .default(""),
  mobile_number: z
    .string()
    .max(20, "Mobile number too long")
    .trim()
    .default(""),
  address: z
    .string()
    .max(1000, "Address too long")
    .trim()
    .default(""),
  loan_amount: z
    .number()
    .min(0, "Loan amount cannot be negative")
    .max(99999999.99, "Amount too large")
    .default(0),
  interest_rate: z
    .number()
    .min(0, "Interest rate cannot be negative")
    .max(999.99, "Rate too large")
    .default(0),
  early_settlement_enabled: z.boolean().default(false),
  early_settlement_interest_installments: z
    .number()
    .int("Must be a whole number")
    .min(0, "Cannot be negative")
    .max(360, "Maximum 360 installments")
    .default(7),
  principal_installment_amount: z
    .number()
    .min(0, "Principal installment cannot be negative")
    .max(99999999.99, "Amount too large")
    .default(0),
});

export const updateClientSchema = createClientSchema.partial();

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
