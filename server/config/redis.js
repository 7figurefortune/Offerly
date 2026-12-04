import { createClient } from "redis";
import logger from "./logger.js";

let redisClient = null;

export const connectRedis = async (uri) => {
  const redisUrl = uri || process.env.REDIS_URI;
  if (!redisUrl) {
    throw new Error("REDIS_URI is not defined");
  }

  const client = createClient({ url: redisUrl });
  client.on("error", (err) => logger.error("Redis Error", err));

  try {
    await client.connect();
    logger.info("Redis connected");
    redisClient = client;
    return client;
  } catch (error) {
    logger.error("Redis Connection failed:", error.message);
    throw error;
  }
};

export const getRedisClient = () => redisClient;