import { Router } from "express";
import cors from "cors";
import {
  getInstallStatus,
  validateInstallConfig,
  completeInstallation,
} from "./install.controller.js";

const router = Router();

const installCors = cors({
  origin: true,
  credentials: true,
});

router.use(installCors);

router.get("/status", getInstallStatus);
router.post("/validate", validateInstallConfig);
router.post("/complete", completeInstallation);

export default router;