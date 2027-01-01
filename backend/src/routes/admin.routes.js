
const express = require("express");

const router = express.Router();

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/authorize.middleware");

const {
  getQueueTokens,
  startProcessing,
  completeToken,
  cancelToken,
} = require("../controllers/adminToken.controller");

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Admin dashboard and queue token management
 */

router.use(authenticate);
router.use(authorize("admin"));

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     summary: Get admin dashboard
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Admin dashboard retrieved successfully
 */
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
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: queueId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Queue tokens retrieved successfully
 */
router.get("/tokens/queue/:queueId", getQueueTokens);

/**
 * @swagger
 * /api/admin/tokens/{tokenId}/process:
 *   patch:
 *     summary: Start processing a token
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tokenId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Token processing started
 */
router.patch("/tokens/:tokenId/process", startProcessing);

/**
 * @swagger
 * /api/admin/tokens/{tokenId}/complete:
 *   patch:
 *     summary: Complete a token
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tokenId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Token completed successfully
 */
router.patch("/tokens/:tokenId/complete", completeToken);

/**
 * @swagger
 * /api/admin/tokens/{tokenId}/cancel:
 *   patch:
 *     summary: Cancel a token
 *     description: Cancels the specified customer token.
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: tokenId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Token cancelled successfully
 */
router.patch("/tokens/:tokenId/cancel", cancelToken);

module.exports = router;
