
const mongoose = require("mongoose");
require("dotenv").config();

async function updateQueueCounter() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const result = await mongoose.connection
      .collection("queues")
      .updateOne(
        {
          _id: new mongoose.Types.ObjectId(
            "6b2cb9b678447c186ef5eebc"
          ),
        },
        {
          $set: { nextTokenNumber: 5 },
        }
      );

    console.log("Update result:", result);

    const queue = await mongoose.connection
      .collection("queues")
      .findOne({
        _id: new mongoose.Types.ObjectId(
          "6b2cb9b678447c186ef5eebc"
        ),
      });

    console.log("Updated queue:", {
      name: queue?.name,
      currentTokenNumber: queue?.currentTokenNumber,
      nextTokenNumber: queue?.nextTokenNumber,
    });
  } catch (error) {
    console.error("Update failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

updateQueueCounter();
