const mongoose = require("mongoose");

const Queue = require("../models/Queue");
const Token = require("../models/Token");

const {
  emitToQueue,
  emitToUser,
} = require("../sockets/socket");

// ========================================
// CONFIGURATION
// ========================================

const TOKEN_STATUS = {
  WAITING: "WAITING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  SKIPPED: "SKIPPED",
};

const ACTIVE_STATUSES = [
  TOKEN_STATUS.WAITING,
  TOKEN_STATUS.PROCESSING,
];

// ========================================
// ERROR HANDLER
// ========================================

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// ========================================
// VALIDATION HELPERS
// ========================================

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const getCustomerId = (req) => {
  const customerId = req.user?._id || req.user?.id;

  if (!customerId || !isValidObjectId(customerId)) {
    throw createError("Invalid customer account", 401);
  }

  return customerId;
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

// ========================================
// QUEUE CONCURRENCY LOCK
// ========================================

const lockQueue = async (queueId, session) => {
  const result = await Queue.updateOne(
    { _id: queueId },
    { $inc: { __v: 1 } },
    { session }
  );

  if (result.matchedCount === 0) {
    throw createError("Queue not found", 404);
  }

  const queue = await Queue.findById(queueId).session(session);

  if (!queue) {
    throw createError("Queue not found", 404);
  }

  return queue;
};

// ========================================
// WAITING TIME CALCULATION
// ========================================

// averageServiceTime is stored in minutes.

const calculateRemainingServiceTime = (
  processingToken,
  averageServiceTime
) => {
  if (!processingToken) return 0;

  if (!processingToken.processingStartedAt) {
    return averageServiceTime;
  }

  const elapsed =
    (Date.now() -
      new Date(processingToken.processingStartedAt).getTime()) /
    60000;

  return Math.max(0, averageServiceTime - elapsed);
};

// ========================================
// RECALCULATE WAITING TIMES
// ========================================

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

  const operations = waitingTokens.map((token, index) => ({
    updateOne: {
      filter: {
        _id: token._id,
        status: TOKEN_STATUS.WAITING,
      },
      update: {
        $set: {
          estimatedWaitingTime:
            remainingTime + index * averageServiceTime,
        },
      },
    },
  }));

  await Token.bulkWrite(operations, { session });
};

// ========================================
// EMIT UPDATED QUEUE POSITIONS
// ========================================

const emitWaitingPositionUpdates = async (queueId) => {
  try {
    const waitingTokens = await Token.find({
      queue: queueId,
      status: TOKEN_STATUS.WAITING,
    })
      .sort({ joinedAt: 1, tokenNumber: 1 })
      .select(
        "_id tokenNumber customer status estimatedWaitingTime joinedAt"
      )
      .lean();

    for (let index = 0; index < waitingTokens.length; index++) {
      const token = waitingTokens[index];

      notifyCustomer(
        token.customer,
        "queue:position_updated",
        {
          queueId: String(queueId),
          tokenId: String(token._id),
          tokenNumber: token.tokenNumber,
          status: token.status,
          position: index + 1,
          estimatedWaitingTime: token.estimatedWaitingTime,
        }
      );
    }

    notifyQueue(queueId, "queue:position_updated", {
      queueId: String(queueId),
      waitingCount: waitingTokens.length,
      updatedAt: new Date(),
    });
  } catch (error) {
    console.error(
      "Queue position update failed:",
      error.message
    );
  }
};

// ========================================
// JOIN QUEUE
// ========================================

// POST /api/tokens/:queueId/join

const joinQueue = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const customerId = getCustomerId(req);
    const { queueId } = req.params;

    if (!isValidObjectId(queueId)) {
      throw createError("Invalid queue ID");
    }

    let createdToken;
    let position;
    let queueName;

    await session.withTransaction(async () => {
      // Serialize operations modifying this queue.
      const queue = await lockQueue(queueId, session);

      if (queue.status !== "active") {
        throw createError(
          "This queue is not currently accepting customers",
          409
        );
      }

      // Prevent duplicate active tokens.
      const existingToken = await Token.findOne({
        queue: queueId,
        customer: customerId,
        status: { $in: ACTIVE_STATUSES },
      }).session(session);

      if (existingToken) {
        throw createError(
          "You already have an active token in this queue",
          409
        );
      }

      // Check queue capacity.
      const activeCount = await Token.countDocuments({
        queue: queueId,
        status: { $in: ACTIVE_STATUSES },
      }).session(session);

      if (activeCount >= queue.maxQueueCapacity) {
        throw createError("Queue is currently full", 409);
      }

      // Allocate a unique sequential token number.
      // nextTokenNumber represents the next available number.
      const allocation = await Queue.findOneAndUpdate(
        {
          _id: queueId,
          status: "active",
        },
        {
          $inc: { nextTokenNumber: 1 },
        },
        {
          new: false,
          session,
        }
      );

      if (!allocation) {
        throw createError("Unable to allocate token", 409);
      }

      const tokenNumber = allocation.nextTokenNumber;

      // Find the currently processing token.
      const processingToken = await Token.findOne({
        queue: queueId,
        status: TOKEN_STATUS.PROCESSING,
      }).session(session);

      // Find existing waiting customers.
      const waitingCount = await Token.countDocuments({
        queue: queueId,
        status: TOKEN_STATUS.WAITING,
      }).session(session);

      const remainingTime = calculateRemainingServiceTime(
        processingToken,
        queue.averageServiceTime
      );

      position = waitingCount + 1;

      const estimatedWaitingTime =
        remainingTime +
        waitingCount * queue.averageServiceTime;

      const [token] = await Token.create(
        [
          {
            tokenNumber,
            queue: queueId,
            customer: customerId,
            status: TOKEN_STATUS.WAITING,
            estimatedWaitingTime,
          },
        ],
        { session }
      );

      createdToken = token;
      queueName = queue.name;

      // Recalculate all waiting token estimates.
      await recalculateWaitingTimes(
        queueId,
        queue.averageServiceTime,
        session
      );
    });

    // Notifications happen after the transaction commits.
    const payload = {
      message: "Successfully joined the queue",
      queueId: String(queueId),
      token: createdToken,
      position,
      estimatedWaitingTime:
        createdToken.estimatedWaitingTime,
      updatedAt: new Date(),
    };

    notifyCustomer(
      customerId,
      "token:created",
      payload
    );

    notifyQueue(queueId, "token:created", payload);

    await emitWaitingPositionUpdates(queueId);

    return res.status(201).json({
      success: true,
      message: "Successfully joined the queue",
      queueName,
      token: createdToken,
      position,
      estimatedWaitingTime:
        createdToken.estimatedWaitingTime,
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(
        createError(
          "Duplicate token or active queue entry detected",
          409
        )
      );
    }

    next(error);
  } finally {
    await session.endSession();
  }
};

// ========================================
// CANCEL TOKEN
// ========================================

// PATCH /api/tokens/:tokenId/cancel

const cancelToken = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const customerId = getCustomerId(req);
    const { tokenId } = req.params;

    if (!isValidObjectId(tokenId)) {
      throw createError("Invalid token ID");
    }

    let cancelledToken;
    let queueId;

    await session.withTransaction(async () => {
      const tokenReference = await Token.findOne({
        _id: tokenId,
        customer: customerId,
      })
        .select("queue")
        .session(session);

      if (!tokenReference) {
        throw createError("Token not found", 404);
      }

      queueId = tokenReference.queue;

      const queue = await lockQueue(queueId, session);

      const token = await Token.findOne({
        _id: tokenId,
        customer: customerId,
        status: TOKEN_STATUS.WAITING,
      }).session(session);

      if (!token) {
        throw createError(
          "Only waiting tokens can be cancelled",
          409
        );
      }

      token.status = TOKEN_STATUS.CANCELLED;
      token.estimatedWaitingTime = 0;

      await token.save({ session });

      await recalculateWaitingTimes(
        queueId,
        queue.averageServiceTime,
        session
      );

      cancelledToken = token;
    });

    const payload = {
      message: "Token cancelled successfully",
      queueId: String(queueId),
      token: cancelledToken,
      updatedAt: new Date(),
    };

    notifyCustomer(
      customerId,
      "token:cancelled",
      payload
    );

    notifyQueue(
      queueId,
      "token:cancelled",
      payload
    );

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
// GET ACTIVE TOKENS
// ========================================

// GET /api/tokens/active

const getActiveTokens = async (req, res, next) => {
  try {
    const customerId = getCustomerId(req);

    const tokens = await Token.find({
      customer: customerId,
      status: { $in: ACTIVE_STATUSES },
    })
      .populate(
        "queue",
        "name queueCode status averageServiceTime"
      )
      .sort({ joinedAt: -1 })
      .lean();

    const results = [];

    for (const token of tokens) {
      let position = 0;

      if (token.status === TOKEN_STATUS.WAITING) {
        const waitingTokens = await Token.find({
          queue: token.queue._id,
          status: TOKEN_STATUS.WAITING,
        })
          .sort({ joinedAt: 1, tokenNumber: 1 })
          .select("_id")
          .lean();

        position =
          waitingTokens.findIndex(
            (item) => String(item._id) === String(token._id)
          ) + 1;
      }

      results.push({
        ...token,
        position,
      });
    }

    return res.status(200).json({
      success: true,
      count: results.length,
      tokens: results,
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// GET TOKEN HISTORY
// ========================================

// GET /api/tokens/history

const getTokenHistory = async (req, res, next) => {
  try {
    const customerId = getCustomerId(req);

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

    const filter = {
      customer: customerId,
    };

    const [tokens, total] = await Promise.all([
      Token.find(filter)
        .populate("queue", "name queueCode")
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Token.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: tokens.length,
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
// GET TOKEN DETAILS
// ========================================

// GET /api/tokens/:tokenId

const getTokenDetails = async (req, res, next) => {
  try {
    const customerId = getCustomerId(req);
    const { tokenId } = req.params;

    if (!isValidObjectId(tokenId)) {
      throw createError("Invalid token ID");
    }

    const token = await Token.findOne({
      _id: tokenId,
      customer: customerId,
    })
      .populate(
        "queue",
        "name queueCode status averageServiceTime"
      )
      .lean();

    if (!token) {
      throw createError("Token not found", 404);
    }

    let position = 0;

    if (token.status === TOKEN_STATUS.WAITING) {
      const waitingTokens = await Token.find({
        queue: token.queue._id,
        status: TOKEN_STATUS.WAITING,
      })
        .sort({ joinedAt: 1, tokenNumber: 1 })
        .select("_id")
        .lean();

      position =
        waitingTokens.findIndex(
          (item) => String(item._id) === String(token._id)
        ) + 1;
    }

    return res.status(200).json({
      success: true,
      token: {
        ...token,
        position,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ========================================
// EXPORT CONTROLLERS
// ========================================

module.exports = {
  joinQueue,
  cancelToken,
  getActiveTokens,
  getTokenHistory,
  getTokenDetails,
};
