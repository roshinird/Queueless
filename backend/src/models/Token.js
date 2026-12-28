
const mongoose = require("mongoose");

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: Number,
      required: true,
      min: 1,
    },

    queue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Queue",
      required: true,
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: [
        "WAITING",
        "PROCESSING",
        "COMPLETED",
        "CANCELLED",
        "SKIPPED",
      ],
      default: "WAITING",
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },

    processingStartedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    estimatedWaitingTime: {
      type: Number,
      default: 0,
      min: 0,
    },

    actualServiceDuration: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// 1. Prevent duplicate token numbers within the same queue.
tokenSchema.index(
  { queue: 1, tokenNumber: 1 },
  { unique: true }
);

// 2. Improve queue lookup performance.
tokenSchema.index({ queue: 1, status: 1 });

// 3. Improve customer active-token lookup.
tokenSchema.index({ customer: 1, status: 1 });

// 4. Improve customer token history queries.
tokenSchema.index({ customer: 1, updatedAt: -1 });

// 5. Prevent customers from having multiple active tokens
// in the same queue.
tokenSchema.index(
  { queue: 1, customer: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["WAITING", "PROCESSING"] },
    },
  }
);

// 6. CRITICAL: Prevent multiple PROCESSING tokens
// within the same queue at the database level.
tokenSchema.index(
  { queue: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "PROCESSING",
    },
    name: "one_processing_token_per_queue",
  }
);

module.exports = mongoose.model("Token", tokenSchema);
