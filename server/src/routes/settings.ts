import { Router } from "express";
import { getSetting, updateSetting } from "../services/settingsService.js";

const router = Router();

// GET /api/settings/:key
router.get("/:key", async (req, res, next) => {
  try {
    const value = await getSetting(req.params.key, null);
    res.json({ key: req.params.key, value });
  } catch (err) {
    next(err);
  }
});

// POST /api/settings
router.post("/", async (req, res, next) => {
  try {
    const { key, value } = req.body;
    if (!key) return res.status(400).json({ error: "Key is required" });
    await updateSetting(key, value);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
