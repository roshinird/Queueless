
const mongoose = require("mongoose");
const Queue = require("../models/Queue");
const Token = require("../models/Token");

// Create a new queue
const createQueue = async (req, res, next) => {
  try {
    const {
      name,
      description,
      queueCode,
      averageServiceTime,
      maxQueueCapacity,
    } = req.body;

    const existingQueue = await Queue.findOne({ queueCode });

    if (existingQueue) {
      return res.status(409).json({
        success: false,
        message: "A queue with this code already exists",
      });
    }

    const queue = await Queue.create({
      name,
      description,
      queueCode,
      averageServiceTime: averageServiceTime ?? 5,
      maxQueueCapacity: maxQueueCapacity ?? 100,
      admin: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Queue created successfully",
      queue,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A queue with this code already exists",
      });
    }

    next(error);
  }
};

// Get all queues belonging to the logged-in admin
const getAllQueues = async (req, res, next) => {
  try {
    const queues = await Queue.find({
      admin: req.user.id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Queues retrieved successfully",
      count: queues.length,
      queues,
    });
  } catch (error) {
    next(error);
  }
};

// Get all active queues for customers
const getAvailableQueues = async (req, res, next) => {
  try {
    const queues = await Queue.find({
      status: "active",
    })
      .select(
        "name description queueCode averageServiceTime maxQueueCapacity status createdAt"
      )
      .sort({ createdAt: -1 });

    const queuesWithAvailability = await Promise.all(
      queues.map(async (queue) => {
        const waitingCount = await Token.countDocuments({
          queue: queue._id,
          status: { $in: ["WAITING", "PROCESSING"] },
        });

        return {
          ...queue.toObject(),
          waitingCount,
          availableCapacity: Math.max(
            0,
            queue.maxQueueCapacity - waitingCount
          ),
        };
      })
    );

    return res.status(200).json({
      success: true,
      message: "Available queues retrieved successfully",
      count: queuesWithAvailability.length,
      queues: queuesWithAvailability,
    });
  } catch (error) {
    next(error);
  }
};


// Get a single queue by ID
const getQueueById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid queue ID",
      });
    }

    const queue = await Queue.findOne({
      _id: id,
      admin: req.user.id,
    });

    if (!queue) {
      return res.status(404).json({
        success: false,
        message: "Queue not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Queue retrieved successfully",
      queue,
    });
  } catch (error) {
    next(error);
  }
};

// Update an existing queue
const updateQueue = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid queue ID",
      });
    }

    // Only allow admins to update editable queue fields
    const allowedFields = [
      "name",
      "description",
      "queueCode",
      "averageServiceTime",
      "maxQueueCapacity",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updatedQueue = await Queue.findOneAndUpdate(
      {
        _id: id,
        admin: req.user.id,
      },
      {
        $set: updates,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedQueue) {
      return res.status(404).json({
        success: false,
        message: "Queue not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Queue updated successfully",
      queue: updatedQueue,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A queue with this code already exists",
      });
    }

    next(error);
  }
};

// Shared handler for queue status changes
const changeQueueStatus = async (
  req,
  res,
  next,
  allowedCurrentStatuses,
  newStatus,
  successMessage
) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid queue ID",
      });
    }

    const queue = await Queue.findOne({
      _id: id,
      admin: req.user.id,
    });

    if (!queue) {
      return res.status(404).json({
        success: false,
        message: "Queue not found",
      });
    }

    if (!allowedCurrentStatuses.includes(queue.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot change queue status from ${queue.status} to ${newStatus}`,
      });
    }

    // Prevent overwriting a simultaneous status change
    const updatedQueue = await Queue.findOneAndUpdate(
      {
        _id: id,
        admin: req.user.id,
        status: queue.status,
      },
      {
        $set: {
          status: newStatus,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedQueue) {
      return res.status(409).json({
        success: false,
        message: "Queue status changed. Please refresh and try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: successMessage,
      queue: updatedQueue,
    });
  } catch (error) {
    next(error);
  }
};

// Pause an active queue
const pauseQueue = (req, res, next) =>
  changeQueueStatus(
    req,
    res,
    next,
    ["active"],
    "paused",
    "Queue paused successfully"
  );

// Resume a paused queue
const resumeQueue = (req, res, next) =>
  changeQueueStatus(
    req,
    res,
    next,
    ["paused"],
    "active",
    "Queue resumed successfully"
  );

// Close an active or paused queue
const closeQueue = (req, res, next) =>
  changeQueueStatus(
    req,
    res,
    next,
    ["active", "paused"],
    "closed",
    "Queue closed successfully"
  );

// Reopen a closed queue
const activateQueue = (req, res, next) =>
  changeQueueStatus(
    req,
    res,
    next,
    ["closed"],
    "active",
    "Queue activated successfully"
  );

// Clear waiting tokens while preserving token history
const clearQueue = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid queue ID",
      });
    }

    let result;

    await session.withTransaction(async () => {
      const queue = await Queue.findOne({
        _id: id,
        admin: req.user.id,
      }).session(session);

      if (!queue) {
        result = {
          status: 404,
          body: {
            success: false,
            message: "Queue not found",
          },
        };
        return;
      }

      // Do not clear while a customer is being served
      const processingToken = await Token.findOne({
        queue: id,
        status: "PROCESSING",
      }).session(session);

      if (processingToken) {
        result = {
          status: 409,
          body: {
            success: false,
            message:
              "Cannot clear the queue while a token is being processed. Complete or skip it first.",
          },
        };
        return;
      }

      // Cancel waiting tokens instead of deleting them
      const updateResult = await Token.updateMany(
        {
          queue: id,
          status: "WAITING",
        },
        {
          $set: {
            status: "CANCELLED",
          },
        },
        {
          session,
        }
      );

      result = {
        status: 200,
        body: {
          success: true,
          message: "Queue cleared successfully",
          cancelledTokens: updateResult.modifiedCount,
        },
      };
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

module.exports = {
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
};