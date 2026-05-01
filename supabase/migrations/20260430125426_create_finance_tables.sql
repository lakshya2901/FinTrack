/*
  # Financial Installment Tracking System

  ## Summary
  Creates the core tables for tracking loan repayments for Gandhar Investment and Mahalaxmi Finance.

  ## New Tables

  ### clients
  Stores each loan client's agreement details.
  - id: UUID primary key
  - company: One of 'Gandhar Investment' | 'Mahalaxmi Finance'
  - client_name: Full name of the borrower
  - rc_endorsed: Boolean toggle for RC endorsement status
  - agreement_code: Unique agreement identifier string
  - vehicle_no: Vehicle registration number
  - agreement_date: Date agreement was signed
  - installment_amount: Fixed monthly installment in rupees
  - num_installments: Total number of installments
  - created_at, updated_at: Timestamps

  ### payments
  Stores individual payment receipts for each client installment.
  - id: UUID primary key
  - client_id: FK to clients.id
  - installment_no: Which installment number this payment is for
  - received_amount: Amount received in this payment
  - received_date: Date payment was received
  - created_at, updated_at: Timestamps

  ## Security
  - RLS enabled on both tables
  - Policies allow authenticated users to perform full CRUD on their data
  - Public anonymous access allowed (no user accounts in this app)

  ## Notes
  - Due date is always the 28th of each month (derived, not stored)
  - Balance, days delay, and penalty (Afc) are calculated on the fly
  - This schema is designed to be migrated to a multi-user system later
*/

-- Create clients table
CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company text NOT NULL CHECK (company IN ('Gandhar Investment', 'Mahalaxmi Finance')),
  client_name text NOT NULL DEFAULT '',
  rc_endorsed boolean NOT NULL DEFAULT false,
  agreement_code text NOT NULL DEFAULT '',
  vehicle_no text NOT NULL DEFAULT '',
  agreement_date date NOT NULL,
  installment_starts_from_agreement_date boolean NOT NULL DEFAULT false,
  installment_amount numeric(12, 2) NOT NULL DEFAULT 0,
  num_installments integer NOT NULL DEFAULT 1,
  early_settlement_enabled boolean NOT NULL DEFAULT false,
  early_settlement_interest_installments integer NOT NULL DEFAULT 7,
  principal_installment_amount numeric(12, 2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create payments table
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  installment_no integer NOT NULL DEFAULT 1,
  received_amount numeric(12, 2) NOT NULL DEFAULT 0,
  received_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS payments_client_id_idx ON payments(client_id);
CREATE INDEX IF NOT EXISTS payments_installment_no_idx ON payments(client_id, installment_no);
CREATE INDEX IF NOT EXISTS clients_company_idx ON clients(company);
CREATE INDEX IF NOT EXISTS clients_agreement_code_idx ON clients(agreement_code);

-- Enable RLS
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for clients (allow all for this frontend-only app)
CREATE POLICY "Allow select on clients"
  ON clients FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow insert on clients"
  ON clients FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow update on clients"
  ON clients FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete on clients"
  ON clients FOR DELETE
  TO anon, authenticated
  USING (true);

-- RLS Policies for payments (allow all for this frontend-only app)
CREATE POLICY "Allow select on payments"
  ON payments FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow insert on payments"
  ON payments FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow update on payments"
  ON payments FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete on payments"
  ON payments FOR DELETE
  TO anon, authenticated
  USING (true);

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Attach triggers
CREATE TRIGGER update_clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
