import { Router, Request, Response, NextFunction } from "express";
import {
  getAllClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
} from "../services/clientService.js";
import {
  createClientSchema,
  updateClientSchema,
} from "../validators/clientValidator.js";
import { validate } from "../middleware/errorHandler.js";

const router = Router();

function routeParam(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

// GET /api/clients
router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const clients = await getAllClients();
    res.json(clients);
  } catch (err) {
    next(err);
  }
});

// GET /api/clients/:id
router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const client = await getClientById(routeParam(req.params.id));
    if (!client) {
      res.status(404).json({ error: "Client not found" });
      return;
    }
    res.json(client);
  } catch (err) {
    next(err);
  }
});

// POST /api/clients
router.post(
  "/",
  validate(createClientSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const client = await createClient(req.body);
      res.status(201).json(client);
    } catch (err) {
      next(err);
    }
  }
);

// PUT /api/clients/:id
router.put(
  "/:id",
  validate(updateClientSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const client = await updateClient(routeParam(req.params.id), req.body);
      if (!client) {
        res.status(404).json({ error: "Client not found" });
        return;
      }
      res.json(client);
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/clients/:id
router.delete(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await deleteClient(routeParam(req.params.id));
      if (!deleted) {
        res.status(404).json({ error: "Client not found" });
        return;
      }
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;
