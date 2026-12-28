
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");

const env = require("./config/env");

// ========================================
// IMPORT ROUTES
// ========================================

const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const userRoutes = require("./routes/user.routes");
const queueRoutes = require("./routes/queueRoutes");
const tokenRoutes = require("./routes/token.routes");

const app = express();

// ========================================
// SECURITY MIDDLEWARE
// ========================================

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// ========================================
// BODY PARSING MIDDLEWARE
// ========================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ========================================
// SWAGGER API DOCUMENTATION
// ========================================

app.use("/api-docs", (req, res, next) => {
  res.removeHeader("Content-Security-Policy");
  next();
});

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customSiteTitle: "Queueless API Documentation",
  })
);

// ========================================
// API ROUTES
// ========================================

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/user", userRoutes);
app.use("/api/queues", queueRoutes);
app.use("/api/tokens", tokenRoutes);

// ========================================
// GLOBAL 404 HANDLER
// ========================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ========================================
// GLOBAL ERROR HANDLER
// ========================================

app.use((error, req, res, next) => {
  console.error("Global Error Handler:", error);

  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || "Internal server error";

  // MongoDB duplicate key error
  if (error.code === 11000) {
    statusCode = 409;
    message = "A conflicting record already exists.";
  }

  // Mongoose validation error
  if (error.name === "ValidationError") {
    statusCode = 400;
    message = "Database validation failed.";
  }

  // Invalid MongoDB ObjectId
  if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource identifier.";
  }

  // Invalid JSON request body
  if (error instanceof SyntaxError && error.status === 400) {
    statusCode = 400;
    message = "Invalid JSON request body.";
  }

  if (statusCode < 400 || statusCode > 599) {
    statusCode = 500;
  }

  return res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && {
      error: error.name,
    }),
  });
});

// ========================================
// EXPORT APP
// ========================================

module.exports = app;
