
const Redis = require("ioredis");

const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  retryStrategy(times) {
    const delay = Math.min(times * 500, 5000);
    return delay;
  },
});

redis.on("connect", () => {
  console.log("Redis: Connecting...");
});

redis.on("ready", () => {
  console.log("Redis Connected Successfully!");
});

redis.on("error", (error) => {
  console.error("Redis Connection Error:", error.message);
});

redis.on("close", () => {
  console.log("Redis Connection Closed");
});

module.exports = redis;
