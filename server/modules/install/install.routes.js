import { Router } from "express";
import cors from "cors";
import {
  getInstallStatus,
  validateInstall,
  completeInstall,
} from "./install.controller.js";

const router = Router();

// Permissive CORS for install API - allows any origin with credentials
router.use(
  cors({
    origin: true,
    credentials: true,
  })
);

router.get("/status", getInstallStatus);
router.post("/validate", validateInstall);
router.post("/complete", completeInstall);

export default router;