/*
  FinTrack — Migration 002
  Adds prefix, relation_type, and relation_name columns to clients table.
  These are used to display client names as: "Mr. Ramesh Kumar S/O Suresh Kumar"
*/

ALTER TABLE clients ADD COLUMN IF NOT EXISTS prefix text DEFAULT '';
ALTER TABLE clients ADD COLUMN IF NOT EXISTS relation_type text DEFAULT '';
ALTER TABLE clients ADD COLUMN IF NOT EXISTS relation_name text DEFAULT '';
