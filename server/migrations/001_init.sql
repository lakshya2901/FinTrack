/*
  FinTrack — Financial Installment Tracking System
  © Lakshya Babel

  Creates the core tables for tracking loan repayments
  for Gandhar Investment and Mahalaxmi Finance.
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

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Attach triggers (use IF NOT EXISTS via DO block)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_clients_updated_at'
  ) THEN
    CREATE TRIGGER update_clients_updated_at
      BEFORE UPDATE ON clients
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_payments_updated_at'
  ) THEN
    CREATE TRIGGER update_payments_updated_at
      BEFORE UPDATE ON payments
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
END;
$$;
