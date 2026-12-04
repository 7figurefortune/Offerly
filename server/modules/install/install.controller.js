import { validateConnections, writeEnvFile, createAdminUser } from "./install.service.js";
import logger from "../../config/logger.js";

export const getInstallStatus = (req, res) => {
  res.json({ installed: false });
};

export const validateInstall = async (req, res) => {
  const { mongoUri, redisUri } = req.body;

  if (!mongoUri || !redisUri) {
    return res.status(400).json({
      valid: false,
      errors: { general: "MongoDB URI and Redis URI are required" },
    });
  }

  try {
    const result = await validateConnections(mongoUri, redisUri);
    res.json(result);
  } catch (error) {
    logger.error("Validation error:", error.message);
    res.status(500).json({
      valid: false,
      errors: { general: "Validation failed" },
    });
  }
};

export const completeInstall = async (req, res) => {
  const { mongoUri, redisUri, admin } = req.body;

  if (!mongoUri || !redisUri || !admin?.name || !admin?.email || !admin?.password) {
    return res.status(400).json({
      success: false,
      message: "All fields are required",
    });
  }

  try {
    // Write .env file
    writeEnvFile({ mongoUri, redisUri, origin: req.headers.origin });

    // Connect to databases with new config
    const { connectDB } = await import("../../config/db.js");
    const { connectRedis } = await import("../../config/redis.js");
    await connectDB(mongoUri);
    await connectRedis(redisUri);

    // Create admin user
    await createAdminUser(admin);

    logger.info("Installation completed successfully, restarting server...");

    // Send response before exiting
    res.json({ success: true });

    // Allow response to be sent before exiting
    setTimeout(() => {
      process.exit(0);
    }, 100);
  } catch (error) {
    logger.error("Installation failed:", error.message);
    res.status(500).json({
      success: false,
      message: error.message || "Installation failed",
    });
  }
};