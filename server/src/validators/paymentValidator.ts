import { z } from "zod";

export const createPaymentSchema = z.object({
  installment_no: z
    .number()
    .int("Must be a whole number")
    .min(1, "Installment number must be at least 1"),
  received_amount: z
    .number()
    .positive("Received amount must be positive")
    .max(99999999.99, "Amount too large"),
  received_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD format"),
});

export const updatePaymentSchema = createPaymentSchema.partial();

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;
