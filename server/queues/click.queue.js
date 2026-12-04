import { Queue } from "bullmq";
import { getRedisQueueConnection } from "../config/redisQueue.js";

export const clickQueue = new Queue("clickQueue", {
  connection: getRedisQueueConnection(),
});