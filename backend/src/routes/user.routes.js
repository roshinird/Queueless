
const express = require("express");

const router = express.Router();

const authenticate = require("../middleware/auth.middleware");
const authorize = require("../middleware/authorize.middleware");

const PushSubscription = require("../models/PushSubscription");
const {
  saveSubscription,
} = require("../services/pushNotification.service");

// GET /api/user/dashboard
router.get(
  "/dashboard",
  authenticate,
  authorize("user"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Welcome to the user dashboard",
      user: req.user,
    });
  }
);

// POST /api/user/push-subscription
router.post(
  "/push-subscription",
  authenticate,
  authorize("user"),
  async (req, res, next) => {
    try {
      const { subscription } = req.body;

      if (!subscription) {
        return res.status(400).json({
          success: false,
          message: "Push subscription is required.",
        });
      }

      const savedSubscription = await saveSubscription(
        req.user.id,
        subscription,
        req.headers["user-agent"]
      );

      return res.status(201).json({
        success: true,
        message: "Push subscription saved successfully.",
        subscriptionId: savedSubscription._id,
      });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/user/push-subscription
router.delete(
  "/push-subscription",
  authenticate,
  authorize("user"),
  async (req, res, next) => {
    try {
      const { endpoint } = req.body;

      if (!endpoint) {
        return res.status(400).json({
          success: false,
          message: "Subscription endpoint is required.",
        });
      }

      const subscription = await PushSubscription.findOneAndUpdate(
        {
          user: req.user.id,
          endpoint,
        },
        {
          $set: { isActive: false },
        },
        { new: true }
      );

      if (!subscription) {
        return res.status(404).json({
          success: false,
          message: "Push subscription not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Push subscription deactivated successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
