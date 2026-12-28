
const { io } = require("socket.io-client");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const assert = require("assert");

const env = require("../src/config/env");

const User = require("../src/models/User");
const Queue = require("../src/models/Queue");
const Token = require("../src/models/Token");

const BASE_URL = `http://localhost:${env.PORT}`;

const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

const createdUsers = [];
const createdQueues = [];
const createdTokens = [];
const sockets = [];

let passed = 0;
let failed = 0;

const createUser = async (name, role) => {
  const password = await bcrypt.hash("TestPassword123!", 10);

  const user = await User.create({
    fullName: name,
    email: `${name.toLowerCase().replace(/\s/g, "")}${suffix}@test.com`,
    password,
    role,
    accountStatus: "active",
  });

  createdUsers.push(user._id);
  return user;
};

const createQueue = async (name, admin) => {
  const queue = await Queue.create({
    name,
    queueCode: `${name.replace(/\s/g, "").toUpperCase()}${suffix}`,
    admin: admin._id,
  });

  createdQueues.push(queue._id);
  return queue;
};

const createToken = async (queue, customer, status = "WAITING") => {
  const existingTokens = await Token.countDocuments({
    queue: queue._id,
  });

  const token = await Token.create({
    tokenNumber: existingTokens + 1,
    queue: queue._id,
    customer: customer._id,
    status,
  });

  createdTokens.push(token._id);
  return token;
};

const createJWT = (user) => {
  return jwt.sign(
    { userId: user._id.toString() },
    env.JWT_SECRET,
    { expiresIn: "10m" }
  );
};

const connectSocket = async (user) => {
  const socket = io(BASE_URL, {
    auth: {
      token: createJWT(user),
    },
    reconnection: false,
    timeout: 5000,
  });

  sockets.push(socket);

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Socket connection timed out"));
    }, 7000);

    socket.once("connect", () => {
      clearTimeout(timeout);
      resolve();
    });

    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });

  return socket;
};

const joinQueue = (socket, queueId) => {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Queue join acknowledgement timed out"));
    }, 5000);

    socket.emit("queue:join", { queueId }, (response) => {
      clearTimeout(timeout);
      resolve(response);
    });
  });
};

const runTest = async (name, callback) => {
  console.log(`\n${name}`);

  try {
    await callback();
    passed++;
    console.log("PASSED");
  } catch (error) {
    failed++;
    console.log(`FAILED: ${error.message}`);
  }
};

const cleanup = async () => {
  console.log("\nCleaning up test data...");

  sockets.forEach((socket) => socket.disconnect());

  if (mongoose.connection.readyState === 1) {
    await Token.deleteMany({ _id: { $in: createdTokens } });
    await Queue.deleteMany({ _id: { $in: createdQueues } });
    await User.deleteMany({ _id: { $in: createdUsers } });
  }

  await mongoose.disconnect();
  console.log("Cleanup completed.");
};

async function runTests() {
  try {
    assert.notStrictEqual(
      env.NODE_ENV,
      "production",
      "Do not run this test in production."
    );

    console.log("Connecting to MongoDB...");
    await mongoose.connect(env.MONGODB_URI);

    console.log("Creating temporary test accounts and queues...");

    const adminA = await createUser("Test Admin A", "admin");
    const adminB = await createUser("Test Admin B", "admin");

    const customerA = await createUser("Test Customer A", "user");
    const customerB = await createUser("Test Customer B", "user");
    const customerC = await createUser("Test Customer C", "user");

    const queueA = await createQueue("Test Queue A", adminA);
    const queueB = await createQueue("Test Queue B", adminB);

    await createToken(queueA, customerA, "WAITING");
    await createToken(queueB, customerA, "COMPLETED");
    await createToken(queueB, customerB, "WAITING");

    const customerSocketA = await connectSocket(customerA);
    const customerSocketB = await connectSocket(customerB);
    const customerSocketC = await connectSocket(customerC);

    const adminSocketA = await connectSocket(adminA);
    const adminSocketB = await connectSocket(adminB);

    console.log("\nStarting queue room authorization tests...");

    // TEST 1: Customer joins a queue with an active token.
    await runTest("TEST 1: Customer joins their authorized queue", async () => {
      const result = await joinQueue(
        customerSocketA,
        queueA._id.toString()
      );

      assert.strictEqual(result.success, true);
    });

    // TEST 2: Customer cannot join another customer's queue.
    await runTest("TEST 2: Customer cannot join an unauthorized queue", async () => {
      const result = await joinQueue(
        customerSocketB,
        queueA._id.toString()
      );

      assert.strictEqual(result.success, false);
      assert.strictEqual(
        result.message,
        "You are not authorized to join this queue."
      );
    });

    // TEST 3: A completed token does not authorize queue access.
    await runTest("TEST 3: Completed token does not authorize queue access", async () => {
      const result = await joinQueue(
        customerSocketA,
        queueB._id.toString()
      );

      assert.strictEqual(result.success, false);
      assert.strictEqual(
        result.message,
        "You are not authorized to join this queue."
      );
    });

    // TEST 4: A customer with no token cannot join the queue.
    await runTest("TEST 4: Customer without a token cannot join a queue", async () => {
      const result = await joinQueue(
        customerSocketC,
        queueA._id.toString()
      );

      assert.strictEqual(result.success, false);
      assert.strictEqual(
        result.message,
        "You are not authorized to join this queue."
      );
    });

    // TEST 5: Admin joins their own queue.
    await runTest("TEST 5: Admin joins their own queue", async () => {
      const result = await joinQueue(
        adminSocketA,
        queueA._id.toString()
      );

      assert.strictEqual(result.success, true);
    });

    // TEST 6: Admin cannot join another admin's queue.
    await runTest("TEST 6: Admin cannot join another admin's queue", async () => {
      const result = await joinQueue(
        adminSocketA,
        queueB._id.toString()
      );

      assert.strictEqual(result.success, false);
      assert.strictEqual(
        result.message,
        "You are not authorized to join this queue."
      );
    });

    // TEST 7: Second admin joins their own queue.
    await runTest("TEST 7: Second admin joins their own queue", async () => {
      const result = await joinQueue(
        adminSocketB,
        queueB._id.toString()
      );

      assert.strictEqual(result.success, true);
    });

    // TEST 8: Invalid MongoDB ObjectId is rejected.
    await runTest("TEST 8: Invalid queue ID is rejected", async () => {
      const result = await joinQueue(
        customerSocketA,
        "invalid-queue-id"
      );

      assert.strictEqual(result.success, false);
      assert.strictEqual(result.message, "Invalid queue ID.");
    });

    // TEST 9: Missing queue ID is rejected.
    await runTest("TEST 9: Missing queue ID is rejected", async () => {
      const result = await joinQueue(customerSocketA, undefined);

      assert.strictEqual(result.success, false);
      assert.strictEqual(result.message, "Invalid queue ID.");
    });

    console.log("\n====================================");
    console.log("QUEUE ROOM AUTHORIZATION TEST RESULTS");
    console.log("====================================");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total:  ${passed + failed}`);
  } catch (error) {
    console.error("\nTEST SETUP ERROR:", error.message);
    failed++;
  } finally {
    await cleanup();
  }

  if (failed > 0) {
    process.exitCode = 1;
  } else {
    console.log("\nALL QUEUE ROOM AUTHORIZATION TESTS PASSED");
  }
}

runTests();
