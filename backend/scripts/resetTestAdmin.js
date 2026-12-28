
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

async function resetAdminPassword() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing.");
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected.");

    const email = "adminB@example.com";

    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      throw new Error("Admin account not found.");
    }

    if (user.role !== "admin") {
      throw new Error("Safety check failed: account is not an admin.");
    }

    const password = await ask(
      "Enter new admin password (minimum 8 characters): "
    );

    if (password.length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }

    const confirmation = await ask(
      "Type YES to confirm admin password reset: "
    );

    if (confirmation.trim() !== "YES") {
      console.log("Password reset cancelled.");
      return;
    }

    user.password = await bcrypt.hash(password, 12);
    await user.save();

    console.log("Admin password reset successfully.");
  } catch (error) {
    console.error("Password reset failed:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect().catch(() => {});
  }
}

resetAdminPassword();
