import { getRedisQueueConnection } from "../config/redisQueue.js";

const getRedis = () => getRedisQueueConnection();

//increment global counters
export const incrementClickStats = async (click) => {
  const date = new Date().toISOString().slice(0, 10); // yyyy-mm-dd
  const redis = getRedis();

  //total clicks per day
  await redis.hincrby(`stats:click:${date}`, "total", 1);

  //clicks per offer
  await redis.hincrby(`stats:offer:${click.offer}`, "clicks", 1);

  //clicks per affiliate
  await redis.hincrby(
    `stats:affiliate:${click.affiliate}`,
    "clicks",
    1,
  );

  //clicks by country
  if (click.country) {
    await redis.hincrby(
      `stats:country:${click.country}`,
      "clicks",
      1,
    );
  }
};