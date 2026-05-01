import { Router, Request, Response, NextFunction } from "express";
import {
  getPaymentsByClientId,
  getAllPayments,
  createPayment,
  createPaymentsBulk,
  replacePaymentsForClient,
  updatePayment,
  deletePayment,
} from "../services/paymentService.js";
import {
  createPaymentSchema,
  updatePaymentSchema,
} from "../validators/paymentValidator.js";
import { validate } from "../middleware/errorHandler.js";

const router = Router();

function routeParam(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

// GET /api/payments — all payments (for dashboard)
router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const payments = await getAllPayments();
    res.json(payments);
  } catch (err) {
    next(err);
  }
});

// GET /api/clients/:clientId/payments
router.get(
  "/clients/:clientId/payments",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payments = await getPaymentsByClientId(routeParam(req.params.clientId));
      res.json(payments);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/clients/:clientId/payments
router.post(
  "/clients/:clientId/payments",
  validate(createPaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payment = await createPayment(routeParam(req.params.clientId), req.body);
      res.status(201).json(payment);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/clients/:clientId/payments/bulk
router.post(
  "/clients/:clientId/payments/bulk",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createPaymentSchema.array().safeParse(req.body.payments);
      if (!parsed.success) {
        res.status(400).json({ error: "Payments must be an array" });
        return;
      }
      const results = await createPaymentsBulk(routeParam(req.params.clientId), parsed.data);
      res.status(201).json(results);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/clients/:clientId/payments/replace
router.put(
  "/clients/:clientId/payments/replace",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createPaymentSchema.array().safeParse(req.body.payments);
      if (!parsed.success) {
        res.status(400).json({ error: "Payments must be an array" });
        return;
      }
      const results = await replacePaymentsForClient(
        routeParam(req.params.clientId),
        parsed.data
      );
      res.json(results);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/payments/:id
router.put(
  "/:id",
  validate(updatePaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payment = await updatePayment(routeParam(req.params.id), req.body);
      if (!payment) {
        res.status(404).json({ error: "Payment not found" });
        return;
      }
      res.json(payment);
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/payments/:id
router.delete(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await deletePayment(routeParam(req.params.id));
      if (!deleted) {
        res.status(404).json({ error: "Payment not found" });
        return;
      }
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;
