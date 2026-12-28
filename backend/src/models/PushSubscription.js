
const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    keys: {
      p256dh: {
        type: String,
        required: true,
      },

      auth: {
        type: String,
        required: true,
      },
    },

    userAgent: {
      type: String,
      default: "Unknown",
      maxlength: 500,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Find active subscriptions belonging to a user
pushSubscriptionSchema.index({ user: 1, isActive: 1 });

module.exports = mongoose.model(
  "PushSubscription",
  pushSubscriptionSchema
);
