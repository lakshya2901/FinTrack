import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { checkDatabaseConnection, closeDatabasePool } from "./config/database.js";
import { errorHandler } from "./middleware/errorHandler.js";
import clientRoutes from "./routes/clients.js";
import paymentRoutes from "./routes/payments.js";
import cron from "node-cron";
import { generateDailyReport } from "./services/reportService.js";
import settingsRoutes from "./routes/settings.js";
import { getSetting } from "./services/settingsService.js";

dotenv.config();

export const app = express();
const PORT = parseInt(process.env.PORT ?? "3001", 10);
const IS_VERCEL = process.env.VERCEL === "1";

// ─── Middleware ──────────────────────────────────────────────
app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174", "http://localhost:4173"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type"],
  })
);
app.use(express.json({ limit: "1mb" }));

// ─── Routes ─────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/clients", clientRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/settings", settingsRoutes);

// Payment routes that are nested under clients
// e.g., GET /api/clients/:clientId/payments
app.use("/api", paymentRoutes);

// ─── Cron Trigger (for Vercel/External Scheduler) ───────────
app.post("/api/cron/daily-report", async (req, res) => {
  // Check for Vercel Cron header or a custom secret
  const authHeader = req.headers.authorization;
  const isVercelCron = req.headers["x-vercel-cron"] === "1";
  const cronSecret = process.env.CRON_SECRET;

  if (!isVercelCron && (!cronSecret || authHeader !== `Bearer ${cronSecret}`)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Check if automatic emails are enabled
  const isEnabled = await getSetting("daily_emails_enabled", true);
  const targetHour = await getSetting("daily_emails_time", 7);
  
  // Get current hour in IST
  const nowIST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const currentHourIST = nowIST.getHours();

  if (!isEnabled) {
    console.log("⏭️ Daily report skipped (automatic emails disabled in settings)");
    return res.json({ success: true, message: "Daily report skipped (disabled)" });
  }

  if (currentHourIST !== Number(targetHour)) {
    console.log(`⏭️ Daily report skipped (Hour ${currentHourIST} does not match target ${targetHour} IST)`);
    return res.json({ success: true, message: `Skipped (Target: ${targetHour} IST)` });
  }

  try {
    console.log("⏰ Triggering manual daily report via endpoint...");
    await generateDailyReport();
    res.json({ success: true, message: "Daily report generated" });
  } catch (err) {
    console.error("❌ Error running manual daily report:", err);
    res.status(500).json({ error: "Failed to generate report" });
  }
});

// ─── Error Handler (must be last) ───────────────────────────
app.use(errorHandler);

// ─── Start Server (Local Only) ─────────────────────────────
async function start() {
  app.listen(PORT, () => {
    console.log(`\n🚀 FinTrack API server running on http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/api/health`);
    console.log(`   Clients API:  http://localhost:${PORT}/api/clients`);
    console.log(`   Payments API: http://localhost:${PORT}/api/payments\n`);
  });

  // Check database connection without blocking server startup
  checkDatabaseConnection().catch(err => {
    console.error("❌ Background DB connection check failed:", err);
  });

  // ─── Local Cron Jobs ────────────────────────────────────────
  // Schedule daily report check every hour at :00 (local dev)
  cron.schedule("0 * * * *", async () => {
    try {
      const isEnabled = await getSetting("daily_emails_enabled", true);
      const targetHour = await getSetting("daily_emails_time", 7);
      
      const nowIST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
      const currentHourIST = nowIST.getHours();

      if (isEnabled && currentHourIST === Number(targetHour)) {
        await generateDailyReport();
      } else {
        console.log(`⏰ Cron check: Enabled=${isEnabled}, Current=${currentHourIST}, Target=${targetHour}`);
      }
    } catch (err) {
      console.error("❌ Error running scheduled daily report:", err);
    }
  }, {
    timezone: "Asia/Kolkata"
  });
  console.log("⏰ Daily report scheduled for 07:00 AM IST (local only)");
}

// Only start the server if we're not in a Vercel environment
if (!IS_VERCEL) {
  start().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });

  // Graceful shutdown
  process.on("SIGINT", async () => {
    console.log("\nShutting down...");
    await closeDatabasePool();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await closeDatabasePool();
    process.exit(0);
  });
}

export default app;
