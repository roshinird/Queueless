
require("dotenv").config();

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const User = require("../src/models/User");
const Queue = require("../src/models/Queue");
const Token = require("../src/models/Token");

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:5000";
const CONCURRENT_REQUESTS = 20;

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

async function main() {
  let connected = false;

  try {
    assert(process.env.MONGODB_URI, "MONGODB_URI is missing.");
    assert(process.env.JWT_SECRET, "JWT_SECRET is missing.");

    await mongoose.connect(process.env.MONGODB_URI);
    connected = true;

    await Promise.all([User.init(), Queue.init(), Token.init()]);

    // Find the test customer and an active queue.
    const customer = await User.findOne({
      email: (process.env.TEST_USER_EMAIL || "").toLowerCase().trim(),
      role: "user",
      accountStatus: "active",
    });

    assert(customer, "Test user not found. Check TEST_USER_EMAIL.");

    const queue = await Queue.findOne({ status: "active" }).sort({
      createdAt: -1,
    });

    assert(queue, "No active queue found. Create or activate a test queue.");

    // Use a JWT with the same payload as the login controller.
    const token = jwt.sign(
      {
        userId: customer._id.toString(),
        role: customer.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "5m" }
    );

    const endpoint =
      `${BASE_URL}/api/tokens/${queue._id.toString()}/join`;

    console.log("Starting concurrent token generation test...");
    console.log(`Queue: ${queue.name}`);
    console.log(`Requests: ${CONCURRENT_REQUESTS}`);

    const requests = Array.from(
      { length: CONCURRENT_REQUESTS },
      async () => {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });

          const body = await response.json().catch(() => ({}));

          return {
            status: response.status,
            body,
          };
        } catch (error) {
          return {
            status: 0,
            body: { message: error.message },
          };
        }
      }
    );

    const results = await Promise.all(requests);

    const successful = results.filter(
      (result) => result.status === 201 && result.body.success === true
    );

    const conflicts = results.filter((result) => result.status === 409);

    const unexpected = results.filter(
      (result) =>
        !(result.status === 201 && result.body.success === true) &&
        result.status !== 409
    );

    // All simultaneous requests belong to the same customer.
    // Exactly one should create a token; the rest should conflict.
    assert(
      successful.length === 1,
      `Expected exactly 1 successful token creation, got ${successful.length}.`
    );

    assert(
      conflicts.length === CONCURRENT_REQUESTS - 1,
      `Expected ${CONCURRENT_REQUESTS - 1} conflicts, got ${conflicts.length}.`
    );

    assert(
      unexpected.length === 0,
      `Unexpected responses: ${JSON.stringify(
        unexpected.map((item) => ({
          status: item.status,
          message: item.body.message,
        }))
      )}`
    );

    const activeTokens = await Token.find({
      queue: queue._id,
      customer: customer._id,
      status: { $in: ["WAITING", "PROCESSING"] },
    });

    assert(
      activeTokens.length === 1,
      `Expected exactly 1 active token for test customer, found ${activeTokens.length}.`
    );

    const createdToken = successful[0].body.token;

    assert(createdToken, "Successful response did not include a token.");

    console.log("\nPASS: Concurrent token generation test");
    console.log(`Successful requests: ${successful.length}`);
    console.log(`Conflict responses: ${conflicts.length}`);
    console.log(`Active tokens for test user: ${activeTokens.length}`);
    console.log(`Created token number: ${createdToken.tokenNumber}`);
  } catch (error) {
    console.error("\nFAIL: Concurrent token generation test");
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

main();
