import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10, // Reduced for serverless to prevent Neon connection limit exhaustion
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  keepAlive: true,
});

/**
 * Verify database connection on startup.
 */
export async function checkDatabaseConnection(): Promise<void> {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW()");
    console.log(
      `✅ Database connected at ${result.rows[0].now}`
    );
    client.release();
  } catch (error) {
    console.error("❌ Database connection failed:", error);
    process.exit(1);
  }
}

/**
 * Graceful shutdown — drain the pool.
 */
export async function closeDatabasePool(): Promise<void> {
  await pool.end();
  console.log("Database pool closed.");
}
