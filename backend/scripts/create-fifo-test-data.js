
require("dotenv").config();
const mongoose = require("mongoose");

const Token = require("../src/models/Token");
const User = require("../src/models/User");

const QUEUE_ID = "6b2cb9b678447c186ef5eebc";

async function createFifoTestData() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected");

    const queueId = new mongoose.Types.ObjectId(QUEUE_ID);

    // Find two existing customer accounts.
    const customers = await User.find({ role: "user" })
      .limit(2)
      .select("_id");

    if (customers.length < 2) {
      throw new Error("Two customer accounts are required.");
    }

    // Verify that the queue exists.
    const Queue = require("../src/models/Queue");
    const queue = await Queue.findById(queueId);

    if (!queue) {
      throw new Error("Queue not found.");
    }

    // Check whether these customers already have active tokens.
    for (const customer of customers) {
      const existing = await Token.findOne({
        queue: queueId,
        customer: customer._id,
        status: { $in: ["WAITING", "PROCESSING"] }
      });

      if (existing) {
        throw new Error(
          `Customer ${customer._id} already has an active token.`
        );
      }
    }

    // Determine the next available token numbers.
    const lastToken = await Token.findOne({ queue: queueId })
      .sort({ tokenNumber: -1 })
      .select("tokenNumber");

    const startNumber = lastToken
      ? lastToken.tokenNumber + 1
      : 1;

    const firstTime = new Date();
    const secondTime = new Date(firstTime.getTime() + 5000);

    // Create both tokens.
    const firstToken = await Token.create({
      tokenNumber: startNumber,
      queue: queueId,
      customer: customers[0]._id,
      status: "WAITING",
      joinedAt: firstTime
    });

    const secondToken = await Token.create({
      tokenNumber: startNumber + 1,
      queue: queueId,
      customer: customers[1]._id,
      status: "WAITING",
      joinedAt: secondTime
    });

    console.log("\nFIFO TEST TOKENS CREATED SUCCESSFULLY\n");

    console.log("OLDEST TOKEN:");
    console.log(firstToken.toObject());

    console.log("\nNEWEST TOKEN:");
    console.log(secondToken.toObject());

  } catch (error) {
    console.error("\nERROR:", error.message);
  } finally {
    await mongoose.disconnect();
    console.log("\nMongoDB disconnected");
  }
}

createFifoTestData();
