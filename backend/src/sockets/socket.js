
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const mongoose = require("mongoose");

const env = require("../config/env");
const User = require("../models/User");
const Queue = require("../models/Queue");
const Token = require("../models/Token");

let io;

// ========================================
// INITIALIZE SOCKET.IO
// ========================================

const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // ========================================
  // SOCKET JWT AUTHENTICATION
  // ========================================

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers.authorization?.replace(
          "Bearer ",
          ""
        );

      if (!token) {
        return next(new Error("Authentication required."));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);

      const user = await User.findById(decoded.userId);

      if (!user) {
        return next(new Error("User not found."));
      }

      if (user.accountStatus !== "active") {
        return next(new Error("Your account is not active."));
      }

      socket.user = {
        id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      };

      next();
    } catch (error) {
      next(new Error("Invalid or expired access token."));
    }
  });

  // ========================================
  // AUTHENTICATED CONNECTION
  // ========================================

  io.on("connection", (socket) => {
    console.log(
      `Socket connected: ${socket.user.id} (${socket.user.role})`
    );

    // Private room for this user.
    socket.join(`user:${socket.user.id}`);

    // General admin room.
    if (socket.user.role === "admin") {
      socket.join("admins");
    }

    // ========================================
    // JOIN A QUEUE ROOM
    // ========================================

    socket.on("queue:join", async (payload = {}, acknowledge) => {
      try {
        const queueId = payload.queueId;

        if (!mongoose.Types.ObjectId.isValid(queueId)) {
          throw new Error("Invalid queue ID.");
        }

        let authorized = false;

        if (socket.user.role === "admin") {
          // An admin can join only a queue they own.
          const ownedQueue = await Queue.exists({
            _id: queueId,
            admin: socket.user.id,
          });

          authorized = Boolean(ownedQueue);
        } else {
          // A customer must have an active token in this queue.
          const activeToken = await Token.exists({
            queue: queueId,
            customer: socket.user.id,
            status: {
              $in: ["WAITING", "PROCESSING"],
            },
          });

          authorized = Boolean(activeToken);
        }

        if (!authorized) {
          throw new Error(
            "You are not authorized to join this queue."
          );
        }

        const room = `queue:${queueId}`;

        await socket.join(room);

        if (typeof acknowledge === "function") {
          acknowledge({
            success: true,
            message: "Joined queue room successfully.",
            queueId,
          });
        }
      } catch (error) {
        if (typeof acknowledge === "function") {
          acknowledge({
            success: false,
            message: error.message,
          });
        } else {
          socket.emit("socket:error", {
            message: error.message,
          });
        }
      }
    });

    // ========================================
    // LEAVE A QUEUE ROOM
    // ========================================

    socket.on("queue:leave", async (payload = {}, acknowledge) => {
      try {
        const queueId = payload.queueId;

        if (!mongoose.Types.ObjectId.isValid(queueId)) {
          throw new Error("Invalid queue ID.");
        }

        await socket.leave(`queue:${queueId}`);

        if (typeof acknowledge === "function") {
          acknowledge({
            success: true,
            message: "Left queue room successfully.",
            queueId,
          });
        }
      } catch (error) {
        if (typeof acknowledge === "function") {
          acknowledge({
            success: false,
            message: error.message,
          });
        }
      }
    });

    // ========================================
    // DISCONNECT
    // ========================================

    socket.on("disconnect", (reason) => {
      console.log(
        `Socket disconnected: ${socket.user.id}`,
        reason
      );
    });
  });

  console.log("Socket.IO initialized successfully.");

  return io;
};

// ========================================
// GET SOCKET INSTANCE
// ========================================

const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO has not been initialized.");
  }

  return io;
};

// ========================================
// SOCKET EVENT HELPERS
// ========================================

const emitToQueue = (queueId, event, data) => {
  getIO().to(`queue:${queueId}`).emit(event, data);
};

const emitToUser = (userId, event, data) => {
  getIO().to(`user:${userId}`).emit(event, data);
};

const emitToAdmins = (event, data) => {
  getIO().to("admins").emit(event, data);
};

module.exports = {
  initializeSocket,
  getIO,
  emitToQueue,
  emitToUser,
  emitToAdmins,
};
