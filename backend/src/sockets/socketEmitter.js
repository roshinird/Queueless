const {
  emitToQueue,
  emitToUser,
} = require("./socket");

const safeEmit = (emitFunction, event, payload) => {
  try {
    emitFunction(event, payload);
  } catch (error) {
    // A socket failure must never undo or invalidate
    // an already committed database operation.
    console.error(
      `Socket broadcast failed for ${event}:`,
      error.message
    );
  }
};

const emitQueueEvent = (queueId, event, payload) => {
  safeEmit(
    (eventName, data) =>
      emitToQueue(queueId.toString(), eventName, data),
    event,
    payload
  );
};

const emitUserEvent = (userId, event, payload) => {
  safeEmit(
    (eventName, data) =>
      emitToUser(userId.toString(), eventName, data),
    event,
    payload
  );
};

module.exports = {
  emitQueueEvent,
  emitUserEvent,
};