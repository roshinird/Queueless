
const express = require("express");
const router = express.Router();

const {
  createQueue,
  getAllQueues,
  getAvailableQueues,
  getQueueById,
  updateQueue,
  pauseQueue,
  resumeQueue,
  closeQueue,
  activateQueue,
  clearQueue,
} = require("../controllers/queue.controller");

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/authorize.middleware");

const validate = require("../middleware/validate.middleware");

const {
  createQueueSchema,
  updateQueueSchema,
} = require("../validations/queue.validation");

// ========================================
// AUTHENTICATION & AUTHORIZATION
// ========================================
// Customers can view active queues
router.get(
  "/available",
  authenticate,
  authorize("user"),
  getAvailableQueues
);
// All routes below require an authenticated admin
router.use(authenticate);
router.use(authorize("admin"));

// ========================================
// QUEUE CRUD ROUTES
// ========================================

// Get all queues belonging to the logged-in admin
router.get("/", getAllQueues);

// Get a single queue by ID
router.get("/:id", getQueueById);

// Create a new queue
router.post(
  "/",
  validate(createQueueSchema),
  createQueue
);

// Update an existing queue
router.patch(
  "/:id",
  validate(updateQueueSchema),
  updateQueue
);

// ========================================
// QUEUE LIFECYCLE ROUTES
// ========================================

// Pause an active queue
router.patch("/:id/pause", pauseQueue);

// Resume a paused queue
router.patch("/:id/resume", resumeQueue);

// Close an active or paused queue
router.patch("/:id/close", closeQueue);

// Reopen a closed queue
router.patch("/:id/activate", activateQueue);

// Cancel all waiting tokens in a queue
router.delete("/:id/clear", clearQueue);

module.exports = router;
