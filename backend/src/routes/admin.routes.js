
const express = require("express");

const router = express.Router();

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/authorize.middleware");

const {
  getQueueTokens,
  startProcessing,
  completeToken,
  skipToken,
} = require("../controllers/adminToken.controller");

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Admin dashboard and queue token management
 */

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     summary: Get admin dashboard
 *     description: Returns the authenticated admin's dashboard information.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Admin dashboard retrieved successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Admin access required
 */
router.use(authenticate);
router.use(authorize("admin"));

router.get("/dashboard", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to the admin dashboard",
    admin: req.user,
  });
});

/**
 * @swagger
 * /api/admin/tokens/queue/{queueId}:
 *   get:
 *     summary: Get tokens belonging to a queue
 *     description: Retrieves the tokens associated with a specific queue.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: queueId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the queue
 *     responses:
 *       200:
 *         description: Queue tokens retrieved successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Queue not found
 */
router.get("/tokens/queue/:queueId", getQueueTokens);

/**
 * @swagger
 * /api/admin/tokens/{tokenId}/process:
 *   patch:
 *     summary: Start processing a token
 *     description: Starts processing the specified customer token.
 *     tags: [Admin]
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
 *         description: Token processing started
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Token not found
 *       409:
 *         description: Token processing conflict
 */
router.patch("/tokens/:tokenId/process", startProcessing);

/**
 * @swagger
 * /api/admin/tokens/{tokenId}/complete:
 *   patch:
 *     summary: Complete a token
 *     description: Marks the specified token as completed.
 *     tags: [Admin]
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
 *         description: Token completed successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Token not found
 *       409:
 *         description: Token completion conflict
 */
router.patch("/tokens/:tokenId/complete", completeToken);

/**
 * @swagger
 * /api/admin/tokens/{tokenId}/skip:
 *   patch:
 *     summary: Skip a token
 *     description: Skips the specified customer token.
 *     tags: [Admin]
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
 *         description: Token skipped successfully
 *       401:
 *         description: Authentication required or invalid token
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Token not found
 *       409:
 *         description: Token skip conflict
 */
router.patch("/tokens/:tokenId/skip", skipToken);

module.exports = router;
