ALTER TABLE clients
ADD COLUMN IF NOT EXISTS mobile_number text DEFAULT '',
ADD COLUMN IF NOT EXISTS address text DEFAULT '',
ADD COLUMN IF NOT EXISTS loan_amount numeric(12, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS interest_rate numeric(5, 2) DEFAULT 0;
