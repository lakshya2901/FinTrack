import { pool } from "../config/database.js";

export async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  const { rows } = await pool.query("SELECT value FROM settings WHERE key = $1", [key]);
  if (rows.length === 0) return defaultValue;
  return rows[0].value;
}

export async function updateSetting(key: string, value: any): Promise<void> {
  await pool.query(
    `INSERT INTO settings (key, value, updated_at)
     VALUES ($1, $2, CURRENT_TIMESTAMP)
     ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP`,
    [key, JSON.stringify(value)]
  );
}
