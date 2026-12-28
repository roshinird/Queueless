
require("dotenv").config();

const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");
const Notification = require("../models/Notification");

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const vapidEmail = process.env.VAPID_SUBJECT;

if (!publicKey || !privateKey || !vapidEmail) {
  throw new Error("Missing VAPID environment variables");
}

webpush.setVapidDetails(vapidEmail, publicKey, privateKey);

// Save or update a browser's push subscription
const saveSubscription = async (userId, subscription, userAgent) => {
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error("Invalid push subscription");
  }

  return PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      $set: {
        user: userId,
        endpoint: subscription.endpoint,
        keys: subscription.keys,
        userAgent: userAgent || "Unknown",
        isActive: true,
        lastUsedAt: new Date(),
      },
    },
    { new: true, upsert: true, runValidators: true }
  );
};

// Send a push notification to all active browsers of a user
const sendPushNotification = async ({
  userId,
  tokenId,
  queueId,
  title,
  message,
  type,
}) => {
  const notification = await Notification.findOneAndUpdate(
    { token: tokenId, type },
    {
      $setOnInsert: {
        user: userId,
        token: tokenId,
        queue: queueId,
        title,
        message,
        type,
        deliveryStatus: "PENDING",
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }
  );

  // Do not send the same notification twice
  if (notification.deliveryStatus === "SENT") {
    return notification;
  }

  const subscriptions = await PushSubscription.find({
    user: userId,
    isActive: true,
  });

  if (!subscriptions.length) {
    notification.deliveryStatus = "FAILED";
    notification.errorMessage = "No active push subscriptions found";
    await notification.save();
    return notification;
  }

  const payload = JSON.stringify({
    title,
    body: message,
    type,
    tokenId: String(tokenId),
    queueId: String(queueId),
  });

  let sentCount = 0;
  const errors = [];

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        payload
      );

      sentCount++;

      sub.lastUsedAt = new Date();
      await sub.save();
    } catch (error) {
      errors.push(error.message);

      // Remove expired browser subscriptions
      if (error.statusCode === 404 || error.statusCode === 410) {
        sub.isActive = false;
        await sub.save();
      }
    }
  }

  notification.deliveryStatus = sentCount > 0 ? "SENT" : "FAILED";
  notification.sentAt = sentCount > 0 ? new Date() : null;
  notification.errorMessage =
    sentCount > 0 ? null : errors.join("; ").slice(0, 500);

  await notification.save();

  return notification;
};

module.exports = {
  saveSubscription,
  sendPushNotification,
};
