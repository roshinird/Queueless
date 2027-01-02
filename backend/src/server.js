
const http = require("http");

const env = require("./config/env");
const app = require("./app");
const connectDB = require("./config/db");
const redis = require("./config/redis");
const { initializeSocket } = require("./sockets/socket");

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
initializeSocket(server);

// Start server
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Verify Redis connection
    const redisResponse = await redis.ping();

    if (redisResponse !== "PONG") {
      throw new Error("Redis health check failed");
    }

    console.log("Redis Health Check:", redisResponse);

    // Start HTTP server
    server.listen(env.PORT, "0.0.0.0", () => {
      console.log("-----------------------------------");
      console.log("       QUEUELESS BACKEND");
      console.log("-----------------------------------");
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Server running on: http://localhost:${env.PORT}`);
      console.log("Socket.IO initialized successfully.");
      console.log("-----------------------------------");
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);

    await redis.quit().catch(() => {});

    process.exit(1);
  }
};

startServer();
