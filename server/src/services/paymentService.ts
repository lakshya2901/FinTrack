import { pool } from "../config/database.js";
import type {
  CreatePaymentInput,
  UpdatePaymentInput,
} from "../validators/paymentValidator.js";

export interface Payment {
  id: string;
  client_id: string;
  installment_no: number;
  received_amount: number;
  received_date: string;
  created_at: string;
  updated_at: string;
}

export async function getPaymentsByClientId(
  clientId: string
): Promise<Payment[]> {
  const { rows } = await pool.query(
    `SELECT id, client_id, installment_no, received_amount::float,
            received_date::text, created_at, updated_at
     FROM payments
     WHERE client_id = $1
     ORDER BY installment_no ASC, received_date ASC`,
    [clientId]
  );
  return rows;
}

export async function getAllPayments(): Promise<Payment[]> {
  const { rows } = await pool.query(
    `SELECT id, client_id, installment_no, received_amount::float,
            received_date::text, created_at, updated_at
     FROM payments
     ORDER BY created_at DESC`
  );
  return rows;
}

export async function createPayment(
  clientId: string,
  data: CreatePaymentInput
): Promise<Payment> {
  const { rows } = await pool.query(
    `INSERT INTO payments (client_id, installment_no, received_amount, received_date)
     VALUES ($1, $2, $3, $4)
     RETURNING id, client_id, installment_no, received_amount::float,
               received_date::text, created_at, updated_at`,
    [clientId, data.installment_no, data.received_amount, data.received_date]
  );
  return rows[0];
}

export async function updatePayment(
  id: string,
  data: UpdatePaymentInput
): Promise<Payment | null> {
  const fields = Object.keys(data) as (keyof UpdatePaymentInput)[];
  if (fields.length === 0) return null;

  const setClauses: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  for (const field of fields) {
    setClauses.push(`${field} = $${paramIndex}`);
    values.push(data[field]);
    paramIndex++;
  }

  values.push(id);

  const { rows } = await pool.query(
    `UPDATE payments SET ${setClauses.join(", ")}
     WHERE id = $${paramIndex}
     RETURNING id, client_id, installment_no, received_amount::float,
               received_date::text, created_at, updated_at`,
    values
  );

  return rows[0] ?? null;
}

export async function deletePayment(id: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    "DELETE FROM payments WHERE id = $1",
    [id]
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Create multiple payments in a single transaction.
 */
export async function createPaymentsBulk(
  clientId: string,
  payments: CreatePaymentInput[]
): Promise<Payment[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const results: Payment[] = [];
    
    for (const p of payments) {
      const { rows } = await client.query(
        `INSERT INTO payments (client_id, installment_no, received_amount, received_date)
         VALUES ($1, $2, $3, $4)
         RETURNING id, client_id, installment_no, received_amount::float,
                   received_date::text, created_at, updated_at`,
        [clientId, p.installment_no, p.received_amount, p.received_date]
      );
      results.push(rows[0]);
    }
    
    await client.query("COMMIT");
    return results;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Replace all payments for a client in a single transaction.
 */
export async function replacePaymentsForClient(
  clientId: string,
  payments: CreatePaymentInput[]
): Promise<Payment[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM payments WHERE client_id = $1", [clientId]);

    const results: Payment[] = [];
    for (const p of payments) {
      const { rows } = await client.query(
        `INSERT INTO payments (client_id, installment_no, received_amount, received_date)
         VALUES ($1, $2, $3, $4)
         RETURNING id, client_id, installment_no, received_amount::float,
                   received_date::text, created_at, updated_at`,
        [clientId, p.installment_no, p.received_amount, p.received_date]
      );
      results.push(rows[0]);
    }

    await client.query("COMMIT");
    return results;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
