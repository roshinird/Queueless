
const mongoose = require("mongoose");

const Queue = require("../models/Queue");
const Token = require("../models/Token");

const {
  emitToQueue,
  emitToUser,
} = require("../sockets/socket");

const {
  sendPushNotification,
} = require("../services/pushNotification.service");

// ========================================
// CONFIGURATION
// ========================================

const ACTIVE_QUEUE_STATUS = "active";

const TOKEN_STATUS = {
  WAITING: "WAITING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  SKIPPED: "SKIPPED",
};

const TERMINAL_STATUSES = [
  TOKEN_STATUS.COMPLETED,
  TOKEN_STATUS.CANCELLED,
  TOKEN_STATUS.SKIPPED,
];

// ========================================
// HTTP ERROR
// ========================================

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// ========================================
// VALIDATE OBJECT ID
// ========================================

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

// ========================================
// GET ADMIN ID
// ========================================

const getAdminId = (req) => {
  const adminId = req.user?._id || req.user?.id;

  if (!adminId || !isValidObjectId(adminId)) {
    throw createError("Invalid admin account", 401);
  }

  return adminId;
};

// ========================================
// SAFE SOCKET EMISSION
// ========================================

const safeEmit = (emitter, event, payload) => {
  try {
    emitter(event, payload);
  } catch (error) {
    console.error(
      `Socket emission failed: ${event}`,
      error.message
    );
  }
};

const notifyCustomer = (customerId, event, payload) => {
  safeEmit(
    (name, data) =>
      emitToUser(String(customerId), name, data),
    event,
    payload
  );
};

const notifyQueue = (queueId, event, payload) => {
  safeEmit(
    (name, data) =>
      emitToQueue(String(queueId), name, data),
    event,
    payload
  );
};

const notifyQueueOwner = (adminId, event, payload) => {
  safeEmit(
    (name, data) =>
      emitToUser(String(adminId), name, data),
    event,
    payload
  );
};

// ========================================
// PUSH NOTIFICATION
// ========================================

const sendCustomerPush = async (data) => {
  try {
    await sendPushNotification(data);
  } catch (error) {
    console.error(
      "Push notification failed:",
      error.message
    );
  }
};

// ========================================
// SERIALIZE TOKEN
// ========================================

const serializeToken = (token) => {
  if (!token) return null;

  return typeof token.toObject === "function"
    ? token.toObject()
    : token;
};

// ========================================
// EMIT TOKEN STATUS
// ========================================

const emitTokenStatusUpdate = ({
  token,
  queueId,
  adminId,
  event,
  message,
}) => {
  const payload = {
    message,
    queueId: String(queueId),
    token: serializeToken(token),
    updatedAt: new Date(),
  };

  notifyCustomer(token.customer, event, payload);
  notifyQueue(queueId, event, payload);
  notifyQueueOwner(adminId, event, payload);
};

// ========================================
// QUEUE CONCURRENCY LOCK
// ========================================

// All operations that modify the same queue must
// follow this locking strategy.

const lockOwnedQueue = async (
  queueId,
  adminId,
  session
) => {
  const result = await Queue.updateOne(
    {
      _id: queueId,
      admin: adminId,
    },
    {
      $inc: { __v: 1 },
    },
    { session }
  );

  if (result.matchedCount === 0) {
    throw createError(
      "Queue not found or access denied",
      404
    );
  }

  const queue = await Queue.findOne({
    _id: queueId,
    admin: adminId,
  }).session(session);

  if (!queue) {
    throw createError("Queue not found", 404);
  }

  return queue;
};

// ========================================
// WAITING TIME CALCULATION
// ========================================

// Assumption: averageServiceTime is stored in minutes.
// The active token's estimated remaining time is
// calculated using its actual elapsed processing time.

const calculateRemainingServiceTime = (processingToken, averageTime) => {
  if (!processingToken) return 0;

  if (!processingToken.processingStartedAt) {
    return averageTime;
  }

  const elapsed =
    (Date.now() -
      new Date(processingToken.processingStartedAt).getTime()) /
    60000;

  return Math.max(0, averageTime - elapsed);
};

const recalculateWaitingTimes = async (
  queueId,
  averageServiceTime,
  session
) => {
  const processingToken = await Token.findOne({
    queue: queueId,
    status: TOKEN_STATUS.PROCESSING,
  })
    .select("processingStartedAt")
    .session(session);

  const waitingTokens = await Token.find({
    queue: queueId,
    status: TOKEN_STATUS.WAITING,
  })
    .sort({ joinedAt: 1, tokenNumber: 1 })
    .select("_id")
    .session(session);

  if (waitingTokens.length === 0) return;

  const remainingTime = calculateRemainingServiceTime(
    processingToken,
    averageServiceTime
  );

  const operations = waitingTokens.map(
    (token, index) => ({
      updateOne: {
        filter: {
          _id: token._id,
          queue: queueId,
          status: TOKEN_STATUS.WAITING,
        },
        update: {
          $set: {
            estimatedWaitingTime:
              remainingTime +
              index * averageServiceTime,
          },
        },
      },
    })
  );

  await Token.bulkWrite(operations, { session });
};

// ========================================
// EMIT WAITING POSITION UPDATES
// ========================================

const emitWaitingPositionUpdates = async (queueId) => {
  try {
    const waitingTokens = await Token.find({
      queue: queueId,
      status: TOKEN_STATUS.WAITING,
    })
      .select(
        "_id tokenNumber customer status estimatedWaitingTime joinedAt"
      )
      .sort({ joinedAt: 1, tokenNumber: 1 })
      .lean();

    for (let index = 0; index < waitingTokens.length; index++) {
      const token = waitingTokens[index];

      notifyCustomer(token.customer, "queue:position_updated", {
        queueId: String(queueId),
        tokenId: String(token._id),
        tokenNumber: token.tokenNumber,
        status: token.status,
        position: index + 1,
        estimatedWaitingTime: token.estimatedWaitingTime,
        joinedAt: token.joinedAt,
      });
    }

    notifyQueue(queueId, "queue:position_updated", {
      queueId: String(queueId),
      waitingCount: waitingTokens.length,
      updatedAt: new Date(),
    });
  } catch (error) {
    console.error(
      "Waiting position update failed:",
      error.message
    );
  }
};

// ========================================
// GET QUEUE TOKENS
// ========================================

// GET /api/admin/tokens/queue/:queueId

const getQueueTokens = async (req, res, next) => {
  try {
    const adminId = getAdminId(req);
    const { queueId } = req.params;

    if (!isValidObjectId(queueId)) {
      throw createError("Invalid queue ID");
    }

    const queue = await Queue.findOne({
      _id: queueId,
      admin: adminId,
    }).select("name queueCode status averageServiceTime");

    if (!queue) {
      throw createError(
        "Queue not found or access denied",
        404
      );
    }

    const page = Math.max(
      parseInt(req.query.page, 10) || 1,
      1
    );

    const limit = Math.min(
      Math.max(
        parseInt(req.query.limit, 10) || 20,
        1
      ),
      100
    );

    const filter = { queue: queueId };

    if (req.query.status) {
      if (
        !Object.values(TOKEN_STATUS).includes(
          req.query.status
        )
      ) {
        throw createError("Invalid token status");
      }

      filter.status = req.query.status;
    }

    const [tokens, total] = await Promise.all([
      Token.find(filter)
        .populate("customer", "name email")
        .sort({ tokenNumber: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Token.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      queue,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      tokens,
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// START TOKEN PROCESSING
// ========================================

// PATCH /api/admin/tokens/:tokenId/process

const startProcessing = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const adminId = getAdminId(req);
    const { tokenId } = req.params;

    if (!isValidObjectId(tokenId)) {
      throw createError("Invalid token ID");
    }

    let processedToken;
    let queueId;

    await session.withTransaction(async () => {
      const tokenReference = await Token.findById(tokenId)
        .select("queue")
        .session(session);

      if (!tokenReference) {
        throw createError("Token not found", 404);
      }

      const queue = await lockOwnedQueue(
        tokenReference.queue,
        adminId,
        session
      );

      if (queue.status !== ACTIVE_QUEUE_STATUS) {
        throw createError("Queue is not active");
      }

      const existingProcessing = await Token.findOne({
        queue: queue._id,
        status: TOKEN_STATUS.PROCESSING,
      }).session(session);

      if (existingProcessing) {
        throw createError(
          "Another token is already being processed"
        );
      }

      // Enforce FIFO: the oldest waiting token
      // must be processed first.

      const nextToken = await Token.findOne({
        queue: queue._id,
        status: TOKEN_STATUS.WAITING,
      })
        .sort({ joinedAt: 1, tokenNumber: 1 })
        .session(session);

      if (
        !nextToken ||
        String(nextToken._id) !== String(tokenId)
      ) {
        throw createError(
          "Please process the oldest waiting token first"
        );
      }

      const now = new Date();

      const token = await Token.findOneAndUpdate(
        {
          _id: tokenId,
          queue: queue._id,
          status: TOKEN_STATUS.WAITING,
        },
        {
          $set: {
            status: TOKEN_STATUS.PROCESSING,
            processingStartedAt: now,
            estimatedWaitingTime: 0,
          },
        },
        {
          new: true,
          session,
        }
      );

      if (!token) {
        throw createError(
          "Token is no longer available for processing"
        );
      }

      queue.currentTokenNumber = token.tokenNumber;

      await queue.save({ session });

      await recalculateWaitingTimes(
        queue._id,
        queue.averageServiceTime,
        session
      );

      processedToken = token;
      queueId = queue._id;
    });

    await sendCustomerPush({
      userId: processedToken.customer,
      tokenId: processedToken._id,
      queueId,
      title: "Your turn has started!",
      message: `Your token #${processedToken.tokenNumber} is now being processed.`,
      type: "ORDER_PROCESSING",
    });

    emitTokenStatusUpdate({
      token: processedToken,
      queueId,
      adminId,
      event: "token:processing",
      message: "Your order is now being processed",
    });

    await emitWaitingPositionUpdates(queueId);

    return res.status(200).json({
      success: true,
      message: "Token processing started",
      token: processedToken,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

// ========================================
// COMPLETE TOKEN
// ========================================

// PATCH /api/admin/tokens/:tokenId/complete

const completeToken = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const adminId = getAdminId(req);
    const { tokenId } = req.params;

    if (!isValidObjectId(tokenId)) {
      throw createError("Invalid token ID");
    }

    let completedToken;
    let queueId;

    await session.withTransaction(async () => {
      const tokenReference = await Token.findById(tokenId)
        .select("queue")
        .session(session);

      if (!tokenReference) {
        throw createError("Token not found", 404);
      }

      const queue = await lockOwnedQueue(
        tokenReference.queue,
        adminId,
        session
      );

      const token = await Token.findOne({
        _id: tokenId,
        queue: queue._id,
        status: TOKEN_STATUS.PROCESSING,
      }).session(session);

      if (!token) {
        throw createError(
          "Only a processing token can be completed"
        );
      }

      const now = new Date();

      token.status = TOKEN_STATUS.COMPLETED;
      token.completedAt = now;

      token.actualServiceDuration = Math.max(
        0,
        (now - token.processingStartedAt) / 60000
      );

      await token.save({ session });

      // Keep the last served token number.
      // The next processing operation will update it.

      await recalculateWaitingTimes(
        queue._id,
        queue.averageServiceTime,
        session
      );

      completedToken = token;
      queueId = queue._id;
    });

    await sendCustomerPush({
      userId: completedToken.customer,
      tokenId: completedToken._id,
      queueId,
      title: "Order completed!",
      message: `Your token #${completedToken.tokenNumber} has been completed. Thank you!`,
      type: "ORDER_COMPLETED",
    });

    emitTokenStatusUpdate({
      token: completedToken,
      queueId,
      adminId,
      event: "token:completed",
      message: "Your order has been completed",
    });

    await emitWaitingPositionUpdates(queueId);

    return res.status(200).json({
      success: true,
      message: "Token completed successfully",
      token: completedToken,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

// ========================================
// SKIP TOKEN
// ========================================

// PATCH /api/admin/tokens/:tokenId/cancel


// CANCEL TOKEN
// PATCH /api/admin/tokens/:tokenId/cancel

const cancelToken = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const adminId = getAdminId(req);
    const { tokenId } = req.params;

    if (!isValidObjectId(tokenId)) {
      throw createError("Invalid token ID");
    }

    let cancelledToken;
    let queueId;

    await session.withTransaction(async () => {
      const tokenReference = await Token.findById(tokenId)
        .select("queue")
        .session(session);

      if (!tokenReference) {
        throw createError("Token not found", 404);
      }

      const queue = await lockOwnedQueue(
        tokenReference.queue,
        adminId,
        session
      );

      const token = await Token.findOne({
        _id: tokenId,
        queue: queue._id,
        status: {
          $in: [
            TOKEN_STATUS.WAITING,
            TOKEN_STATUS.PROCESSING,
          ],
        },
      }).session(session);

      if (!token) {
        throw createError("Token cannot be cancelled");
      }

      const now = new Date();

      if (
        token.status === TOKEN_STATUS.PROCESSING &&
        token.processingStartedAt
      ) {
        token.actualServiceDuration = Math.max(
          0,
          (now - token.processingStartedAt) / 60000
        );
      }

      token.status = TOKEN_STATUS.CANCELLED;
      token.completedAt = now;
      token.estimatedWaitingTime = 0;

      await token.save({ session });

      await recalculateWaitingTimes(
        queue._id,
        queue.averageServiceTime,
        session
      );

      cancelledToken = token;
      queueId = queue._id;
    });

    emitTokenStatusUpdate({
      token: cancelledToken,
      queueId,
      adminId,
      event: "token:cancelled",
      message: "Your token has been cancelled by the admin",
    });

    await emitWaitingPositionUpdates(queueId);

    return res.status(200).json({
      success: true,
      message: "Token cancelled successfully",
      token: cancelledToken,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};


// ========================================
// EXPORT
// ========================================

module.exports = {
  getQueueTokens,
  startProcessing,
  completeToken,
  cancelToken,
};
