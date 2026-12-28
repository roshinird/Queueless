
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");
const User = require("../src/models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question) =>
  new Promise((resolve) => rl.question(question, resolve));

async function resetCustomerPassword() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from .env");
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected.");

    const email = (await ask("Customer email: "))
      .trim()
      .toLowerCase();

    const password = await ask("Enter a new password (minimum 8 characters): ");

    if (password.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      throw new Error("Customer account not found.");
    }

    if (user.role !== "user") {
      throw new Error("Safety check failed: account is not a customer.");
    }

    const confirmation = await ask(
      `Reset password for ${user.email}? Type YES to confirm: `
    );

    if (confirmation.trim() !== "YES") {
      console.log("Password reset cancelled.");
      return;
    }

    user.password = await bcrypt.hash(password, 12);
    await user.save();

    console.log("Customer password reset successfully.");
  } catch (error) {
    console.error("Password reset failed:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect().catch(() => {});
  }
}

resetCustomerPassword();
