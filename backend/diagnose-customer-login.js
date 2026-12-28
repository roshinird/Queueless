require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./src/models/User");

async function main() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("Database:", mongoose.connection.name);

    const accounts = [
      {
        email: "customer1@queueless.com",
        password: "QueueTest@2026A"
      },
      {
        email: "customer2@queueless.com",
        password: "QueueTest@2026B"
      }
    ];

    for (const account of accounts) {
      const user = await User.findOne({
        email: account.email,
        role: "user"
      }).select("+password");

      if (!user) {
        console.log(account.email, "ACCOUNT NOT FOUND");
        continue;
      }

      const matches = await bcrypt.compare(
        account.password,
        user.password
      );

      console.log(account.email);
      console.log("Account status:", user.accountStatus);
      console.log("Password hash exists:", Boolean(user.password));
      console.log("Password matches:", matches);
      console.log("-------------------------");
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
