
const express = require("express");

const router = express.Router();

const authenticate = require("../middleware/auth.middleware");

// Import authentication controller
const {
  registerUser,
  loginUser,
} = require("../controllers/auth.controller");

/**
 * @swagger
 * tags:
 *   name: Authentication
 *   description: User registration, login and authentication
 */

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Authentication]
 *     security: []
 *     description: Creates a new Queueless user account.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Registration fields depend on the existing controller validation.
 *             additionalProperties: true
 *     responses:
 *       201:
 *         description: User registered successfully
 *       400:
 *         description: Invalid request or validation error
 *       409:
 *         description: User already exists
 *       500:
 *         description: Internal server error
 */

// Registration route
router.post("/register", registerUser);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Authentication]
 *     security: []
 *     description: Authenticates an existing user and returns login information.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             description: Login fields depend on the existing controller validation.
 *             additionalProperties: true
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Invalid credentials
 *       500:
 *         description: Internal server error
 */

// Login route
router.post("/login", loginUser);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get currently authenticated user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     description: Retrieves the currently authenticated user's information.
 *     responses:
 *       200:
 *         description: Authenticated user retrieved successfully
 *       401:
 *         description: Unauthorized or invalid JWT
 */

// Get currently authenticated user
router.get("/me", authenticate, (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authenticated user retrieved successfully",
    user: req.user,
  });
});

module.exports = router;
