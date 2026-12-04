import mongoose from "mongoose";
import { createClient } from "redis";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import User from "../user/user.model.js";
import logger from "../../config/logger.js";

const ENV_PATH = path.resolve(process.cwd(), ".env");

export const validateConnections = async (mongoUri, redisUri) => {
  const errors = {};

  const mongoPromise = (async () => {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
      });
      await conn.connection.close();
      return true;
    } catch (err) {
      errors.mongo = err.message;
      return false;
    }
  })();

  const redisPromise = (async () => {
    try {
      const client = createClient({ url: redisUri });
      await client.connect();
      await client.ping();
      await client.quit();
      return true;
    } catch (err) {
      errors.redis = err.message;
      return false;
    }
  })();

  const [mongoOk, redisOk] = await Promise.all([mongoPromise, redisPromise]);

  return {
    valid: mongoOk && redisOk,
    errors: Object.keys(errors).length ? errors : undefined,
  };
};

export const writeEnvFile = (config, requestOrigin) => {
  const jwtSecret = crypto.randomBytes(32).toString("hex");
  const clientUrl = config.clientUrl || requestOrigin || "http://localhost:5173";

  const envContent = `# Database
MONGO_URI=${config.mongoUri}
REDIS_URI=${config.redisUri}

# Server
PORT=5000
NODE_ENV=production

# Auth
JWT_SECRET=${jwtSecret}

# Client URL (for CORS)
CLIENT_URL=${clientUrl}
`;

  fs.writeFileSync(ENV_PATH, envContent, { mode: 0o600 });
  logger.info(".env file created successfully");
};

export const createAdminUser = async (adminData) => {
  const existing = await User.findOne({ email: adminData.email.toLowerCase() });
  if (existing) {
    throw new Error("Admin user with this email already exists");
  }

  const user = await User.create({
    name: adminData.name,
    email: adminData.email.toLowerCase(),
    password: adminData.password,
    role: "admin",
    isActive: true,
  });

  logger.info(`Admin user created: ${user.email}`);
  return user;
};

export const runMigrations = async () => {
  logger.info("Mongoose auto-index will handle indexes on first connection");
  return true;
};