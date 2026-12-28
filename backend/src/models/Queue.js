
const mongoose = require("mongoose");

const queueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Queue name is required"],
      trim: true,
      minlength: [3, "Queue name must contain at least 3 characters"],
      maxlength: [100, "Queue name cannot exceed 100 characters"],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
      default: "",
    },

    queueCode: {
      type: String,
      required: [true, "Queue code is required"],
      unique: true,
      uppercase: true,
      trim: true,
    },

    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Queue admin is required"],
      index: true,
    },

    status: {
      type: String,
      enum: ["active", "paused", "closed"],
      default: "active",
      index: true,
    },

    currentTokenNumber: {
      type: Number,
      default: 0,
      min: 0,
    },

    nextTokenNumber: {
      type: Number,
      default: 1,
      min: 1,
    },

    averageServiceTime: {
      type: Number,
      default: 5,
      min: 1,
      max: 240,
    },

    maxQueueCapacity: {
      type: Number,
      default: 100,
      min: 1,
    },
  },
  {
    timestamps: true,
  }
);

queueSchema.index({ admin: 1, status: 1 });

const Queue = mongoose.model("Queue", queueSchema);

module.exports = Queue;
