import { pool } from "../config/database.js";
import type {
  CreateClientInput,
  UpdateClientInput,
} from "../validators/clientValidator.js";

export interface Client {
  id: string;
  company: string;
  client_name: string;
  rc_endorsed: boolean;
  agreement_code: string;
  vehicle_no: string;
  agreement_date: string;
  installment_starts_from_agreement_date: boolean;
  installment_amount: number;
  num_installments: number;
  prefix: string;
  relation_type: string;
  relation_name: string;
  mobile_number: string;
  address: string;
  loan_amount: number;
  interest_rate: number;
  early_settlement_enabled: boolean;
  early_settlement_interest_installments: number;
  principal_installment_amount: number;
  created_at: string;
  updated_at: string;
}

const SELECT_FIELDS = `id, company, client_name, rc_endorsed, agreement_code, vehicle_no,
            agreement_date::text, COALESCE(installment_starts_from_agreement_date, false) as installment_starts_from_agreement_date,
            installment_amount::float, num_installments,
            COALESCE(prefix, '') as prefix, COALESCE(relation_type, '') as relation_type,
            COALESCE(relation_name, '') as relation_name,
            COALESCE(mobile_number, '') as mobile_number, COALESCE(address, '') as address,
            COALESCE(loan_amount::float, 0) as loan_amount, COALESCE(interest_rate::float, 0) as interest_rate,
            COALESCE(early_settlement_enabled, false) as early_settlement_enabled,
            COALESCE(early_settlement_interest_installments, 7) as early_settlement_interest_installments,
            COALESCE(principal_installment_amount::float, 0) as principal_installment_amount,
            created_at, updated_at`;

export async function getAllClients(): Promise<Client[]> {
  const { rows } = await pool.query(
    `SELECT ${SELECT_FIELDS}
     FROM clients
     ORDER BY created_at DESC`
  );
  return rows;
}

export async function getClientById(id: string): Promise<Client | null> {
  const { rows } = await pool.query(
    `SELECT ${SELECT_FIELDS}
     FROM clients WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function createClient(data: CreateClientInput): Promise<Client> {
  const { rows } = await pool.query(
    `INSERT INTO clients (company, client_name, rc_endorsed, agreement_code,
                          vehicle_no, agreement_date, installment_amount, num_installments,
                          prefix, relation_type, relation_name, mobile_number, address, loan_amount, interest_rate,
                          installment_starts_from_agreement_date, early_settlement_enabled,
                          early_settlement_interest_installments, principal_installment_amount)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
     RETURNING ${SELECT_FIELDS}`,
    [
      data.company,
      data.client_name,
      data.rc_endorsed,
      data.agreement_code,
      data.vehicle_no,
      data.agreement_date,
      data.installment_amount,
      data.num_installments,
      data.prefix ?? "",
      data.relation_type ?? "",
      data.relation_name ?? "",
      data.mobile_number ?? "",
      data.address ?? "",
      data.loan_amount ?? 0,
      data.interest_rate ?? 0,
      data.installment_starts_from_agreement_date ?? false,
      data.early_settlement_enabled ?? false,
      data.early_settlement_interest_installments ?? 7,
      data.principal_installment_amount ?? 0,
    ]
  );
  return rows[0];
}

export async function updateClient(
  id: string,
  data: UpdateClientInput
): Promise<Client | null> {
  // Build dynamic SET clause from provided fields
  const fields = Object.keys(data) as (keyof UpdateClientInput)[];
  if (fields.length === 0) return getClientById(id);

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
    `UPDATE clients SET ${setClauses.join(", ")}
     WHERE id = $${paramIndex}
     RETURNING ${SELECT_FIELDS}`,
    values
  );

  return rows[0] ?? null;
}

export async function deleteClient(id: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    "DELETE FROM clients WHERE id = $1",
    [id]
  );
  return (rowCount ?? 0) > 0;
}
