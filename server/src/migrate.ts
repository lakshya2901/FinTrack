import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

async function migrate() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log("🔄 Running database migrations...\n");

    const migrationsDir = join(__dirname, "..", "migrations");
    const migrationFiles = [
      "001_init.sql",
      "002_add_prefix_relation.sql",
      "003_add_client_details.sql",
      "004_add_installment_start_option.sql",
      "005_add_early_settlement_settings.sql",
      "006_add_settings_table.sql"
    ];

    for (const file of migrationFiles) {
      const migrationPath = join(migrationsDir, file);
      const sql = readFileSync(migrationPath, "utf-8");
      await pool.query(sql);
      console.log(`  ✅ ${file}`);
    }

    console.log("✅ Migration completed successfully!");

    // Verify tables
    const { rows } = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);

    console.log("\n📋 Tables in database:");
    for (const row of rows) {
      console.log(`   - ${row.table_name}`);
    }
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
