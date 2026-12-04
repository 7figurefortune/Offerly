import IORedis from "ioredis";

let redisQueueConnection = null;

export const getRedisQueueConnection = () => {
  if (!redisQueueConnection) {
    const redisUrl = process.env.REDIS_URI;
    if (!redisUrl) {
      throw new Error("REDIS_URI is not defined for queue connection");
    }
    redisQueueConnection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
  }
  return redisQueueConnection;
};

export const connectRedisQueue = async () => {
  const conn = getRedisQueueConnection();
  if (conn.status === "wait") {
    await conn.connect();
  }
  return conn;
};

export default {
  get: getRedisQueueConnection,
  connect: connectRedisQueue,
};