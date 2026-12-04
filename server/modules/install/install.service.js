import crypto from "crypto";
import fs from "fs";
import path from "path";
import { connectDB } from "../../config/db.js";
import { connectRedis } from "../../config/redis.js";
import User from "../user/user.model.js";
import logger from "../../config/logger.js";

const ENV_FILE_PATH = path.resolve(".env");

export const validateConnections = async (mongoUri, redisUri) => {
  const errors = {};

  // Validate MongoDB connection
  try {
    const conn = await Promise.race([
      connectDB(mongoUri),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Connection timeout")), 5000)
      ),
    ]);
    await conn.close();
  } catch (error) {
    errors.mongo = error.message;
  }

  // Validate Redis connection
  try {
    const client = await Promise.race([
      connectRedis(redisUri),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Connection timeout")), 5000)
      ),
    ]);
    await client.quit();
  } catch (error) {
    errors.redis = error.message;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors: Object.keys(errors).length > 0 ? errors : undefined,
  };
};

export const writeEnvFile = (config) => {
  const { mongoUri, redisUri, origin } = config;

  const jwtSecret = crypto.randomBytes(32).toString("hex");
  const port = process.env.PORT || 5000;
  const clientUrl = origin || `http://localhost:5173`;

  const envContent = `# Database
MONGO_URI=${mongoUri}
REDIS_URL=${redisUri}

# Security
JWT_SECRET=${jwtSecret}

# Server
PORT=${port}
NODE_ENV=production

# Client
CLIENT_URL=${clientUrl}
`;

  try {
    fs.writeFileSync(ENV_FILE_PATH, envContent, { mode: 0o600 });
    logger.info(".env file written successfully");
  } catch (error) {
    logger.error("Failed to write .env file:", error.message);
    throw new Error(`Failed to write .env file: ${error.message}`);
  }
};

export const createAdminUser = async (adminData) => {
  const { name, email, password } = adminData;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new Error("Admin user with this email already exists");
  }

  const admin = await User.create({
    name,
    email,
    password,
    role: "admin",
    isActive: true,
  });

  logger.info(`Admin user created: ${admin.email}`);
  return admin;
};

export const runMigrations = async () => {
  // Mongoose auto-index handles indexes defined in models
  // This is a no-op for now, but kept for future extensibility
  logger.info("Migrations completed (Mongoose auto-index)");
};