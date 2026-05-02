import { generateDailyReport } from "../services/reportService.js";
import { checkDatabaseConnection, closeDatabasePool } from "../config/database.js";
import dotenv from "dotenv";

dotenv.config();

async function runTest() {
  console.log("🚀 Starting manual report test...");
  
  try {
    await checkDatabaseConnection();
    await generateDailyReport();
    console.log("✅ Test completed successfully.");
  } catch (error) {
    console.error("❌ Test failed:", error);
  } finally {
    await closeDatabasePool();
    process.exit(0);
  }
}

runTest();
