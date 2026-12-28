const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    token: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Token",
      required: true,
    },

    queue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Queue",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    type: {
      type: String,
      enum: [
        "ORDER_PROCESSING",
        "ORDER_COMPLETED",
        "QUEUE_UPDATE",
        "ORDER_CANCELLED",
      ],
      required: true,
    },

    deliveryStatus: {
      type: String,
      enum: ["PENDING", "SENT", "FAILED"],
      default: "PENDING",
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    sentAt: {
      type: Date,
      default: null,
    },

    errorMessage: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

// Retrieve notifications for a user
notificationSchema.index({ user: 1, createdAt: -1 });

// Filter notifications by delivery status
notificationSchema.index({ deliveryStatus: 1 });

// Prevent duplicate notification events for the same token
notificationSchema.index(
  { token: 1, type: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);