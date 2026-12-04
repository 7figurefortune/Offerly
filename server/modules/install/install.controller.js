import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import ApiError from "../../utils/ApiError.js";
import {
  validateConnections,
  writeEnvFile,
  createAdminUser,
  runMigrations,
} from "./install.service.js";

export const getInstallStatus = asyncHandler(async (req, res) => {
  res.status(200).json(
    new ApiResponse(200, { installed: false }, "Install mode active")
  );
});

export const validateInstallConfig = asyncHandler(async (req, res) => {
  const { mongoUri, redisUri } = req.body;

  if (!mongoUri || !redisUri) {
    throw new ApiError(400, "MongoDB URI and Redis URI are required");
  }

  const result = await validateConnections(mongoUri, redisUri);

  if (!result.valid) {
    return res.status(400).json(
      new ApiResponse(400, { valid: false, errors: result.errors }, "Connection validation failed")
    );
  }

  res.status(200).json(
    new ApiResponse(200, { valid: true }, "Connections validated successfully")
  );
});

export const completeInstallation = asyncHandler(async (req, res) => {
  const { mongoUri, redisUri, admin } = req.body;

  if (!mongoUri || !redisUri || !admin) {
    throw new ApiError(400, "MongoDB URI, Redis URI, and admin data are required");
  }

  if (!admin.name || !admin.email || !admin.password) {
    throw new ApiError(400, "Admin name, email, and password are required");
  }

  if (admin.password.length < 6) {
    throw new ApiError(400, "Password must be at least 6 characters");
  }

  const origin = req.headers.origin || req.headers.referer || "http://localhost:5173";

  writeEnvFile({ mongoUri, redisUri, clientUrl: origin }, origin);

  await runMigrations();

  await createAdminUser(admin);

  res.status(200).json(
    new ApiResponse(200, { success: true }, "Installation complete. Server restarting...")
  );

  setTimeout(() => {
    process.exit(0);
  }, 1000);
});