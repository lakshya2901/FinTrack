ALTER TABLE clients
ADD COLUMN IF NOT EXISTS installment_starts_from_agreement_date boolean NOT NULL DEFAULT false;
