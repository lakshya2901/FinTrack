ALTER TABLE clients
ADD COLUMN IF NOT EXISTS early_settlement_enabled boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS early_settlement_interest_installments integer NOT NULL DEFAULT 7,
ADD COLUMN IF NOT EXISTS principal_installment_amount numeric(12, 2) NOT NULL DEFAULT 0;
