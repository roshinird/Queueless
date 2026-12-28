
const express = require("express");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Health
 *   description: Backend server health monitoring
 */

/**
 * @swagger
 * /:
 *   get:
 *     summary: Check API health
 *     description: Checks whether the Queueless backend API is running successfully.
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API is running successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Queueless API is running successfully
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                   example: "2026-12-27T07:30:00.000Z"
 */

// Health check endpoint
router.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Queueless API is running successfully",
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
