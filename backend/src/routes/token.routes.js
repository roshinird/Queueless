
const express = require("express");
const router = express.Router();

const {
  joinQueue,
  cancelToken,
  getActiveTokens,
  getTokenHistory,
  getTokenDetails,
} = require("../controllers/token.controller");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/authorize.middleware");

/**
 * @swagger
 * tags:
 *   name: Customer Tokens
 *   description: Customer token and queue operations
 */

/**
 * @swagger
 * /api/tokens/active:
 *   get:
 *     summary: Get active tokens
 *     description: Retrieves the authenticated customer's active tokens.
 *     tags: [Customer Tokens]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Active tokens retrieved successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Customer access required
 */

/**
 * @swagger
 * /api/tokens/history:
 *   get:
 *     summary: Get token history
 *     description: Retrieves the authenticated customer's token history.
 *     tags: [Customer Tokens]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Token history retrieved successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Customer access required
 */

/**
 * @swagger
 * /api/tokens/{queueId}/join:
 *   post:
 *     summary: Join a queue
 *     description: Allows the authenticated customer to join a queue and receive a token.
 *     tags: [Customer Tokens]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: queueId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the queue to join
 *     responses:
 *       201:
 *         description: Successfully joined the queue
 *       400:
 *         description: Invalid request or queue cannot be joined
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Customer access required
 *       404:
 *         description: Queue not found
 *       409:
 *         description: Queue conflict
 */

/**
 * @swagger
 * /api/tokens/{tokenId}/cancel:
 *   patch:
 *     summary: Cancel a token
 *     description: Cancels a waiting token belonging to the authenticated customer.
 *     tags: [Customer Tokens]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tokenId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the token to cancel
 *     responses:
 *       200:
 *         description: Token cancelled successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Customer access required
 *       404:
 *         description: Token not found
 *       409:
 *         description: Token cannot be cancelled
 */

/**
 * @swagger
 * /api/tokens/{tokenId}:
 *   get:
 *     summary: Get token details
 *     description: Retrieves details and current status of a customer's token.
 *     tags: [Customer Tokens]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tokenId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the token
 *     responses:
 *       200:
 *         description: Token details retrieved successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Customer access required
 *       404:
 *         description: Token not found
 */

// Protect all customer token routes
router.use(authenticate);
router.use(authorize("user"));

// Customer token routes
router.get("/active", getActiveTokens);
router.get("/history", getTokenHistory);
router.post("/:queueId/join", joinQueue);
router.patch("/:tokenId/cancel", cancelToken);
router.get("/:tokenId", getTokenDetails);

module.exports = router;
