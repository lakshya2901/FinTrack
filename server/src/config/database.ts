import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20, // Increased max connection pool size for better concurrency
  idleTimeoutMillis: 60000, // Keep connections alive longer to avoid cold starts
  connectionTimeoutMillis: 15000, // Allow more time for initial serverless wake-up
  keepAlive: true, // Prevent premature connection drops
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
