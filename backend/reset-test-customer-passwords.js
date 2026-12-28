require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");

const User = require("./src/models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main() {
  const accounts = [
    "customer1@queueless.com",
    "customer2@queueless.com",
  ];

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB.");

    for (const email of accounts) {
      const user = await User.findOne({ email, role: "user" });

      if (!user) {
        throw new Error(`Customer account not found: ${email}`);
      }

      if (user.accountStatus !== "active") {
        throw new Error(`Account is not active: ${email}`);
      }
    }

    for (const email of accounts) {
      const password = await ask(`Enter a new password for ${email}: `);
      const confirmation = await ask(`Confirm the new password: `);

      if (password.length < 8 || password !== confirmation) {
        throw new Error("Passwords must match and contain at least 8 characters.");
      }

      const hashedPassword = await bcrypt.hash(password, 12);

      const result = await User.updateOne(
        { email, role: "user", accountStatus: "active" },
        { $set: { password: hashedPassword } }
      );

      if (result.modifiedCount !== 1) {
        throw new Error(`Password update was not confirmed for ${email}`);
      }

      console.log(`Password updated successfully for ${email}.`);
    }

    console.log("\nBoth customer passwords have been updated.");
  } catch (error) {
    console.error("\nError:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

main();
