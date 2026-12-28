
require("dotenv").config();

const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function loginAdmin() {
  try {
    const email = await new Promise((resolve) => {
      rl.question("Admin email: ", resolve);
    });

    const password = await new Promise((resolve) => {
      rl.question("Admin password: ", resolve);
    });

    const BASE_URL =
      process.env.BASE_URL || "http://localhost:5000";

    const response = await fetch(
      `${BASE_URL}/api/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.log("Login failed:", data.message);
      return;
    }

    if (data.user.role !== "admin") {
      console.log("Access denied: This account is not an admin.");
      return;
    }

    console.log("\nAdmin login successful!");
    console.log("Name:", data.user.fullName);
    console.log("Role:", data.user.role);
    console.log("Account:", data.user.accountStatus);

    console.log("\nADMIN JWT:\n");
    console.log(data.token);

  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    rl.close();
  }
}

loginAdmin();
