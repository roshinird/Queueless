
const { io } = require("socket.io-client");
const assert = require("assert");
require("dotenv").config();

const BASE_URL = `http://localhost:${process.env.PORT || 5000}`;

const TEST_EMAIL = process.env.TEST_USER_EMAIL;
const TEST_PASSWORD = process.env.TEST_USER_PASSWORD;

const waitForConnection = (socket) =>
  new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.disconnect();
      reject(new Error("Connection timed out"));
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

async function getTestToken() {
  assert(TEST_EMAIL, "TEST_USER_EMAIL is missing from .env");
  assert(TEST_PASSWORD, "TEST_USER_PASSWORD is missing from .env");

  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: TEST_EMAIL.trim(),
      password: TEST_PASSWORD,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Login HTTP status:", response.status);
    console.error("Login response:", data);

    throw new Error(
      `Login failed: ${data.message || "Unknown error"}`
    );
  }

  assert(data.token, "Login response did not contain a JWT");

  return data.token;
}

async function testValidToken(token) {
  console.log("\nTEST 1: Valid JWT");

  const socket = io(BASE_URL, {
    auth: { token },
    reconnection: false,
    timeout: 5000,
  });

  try {
    await waitForConnection(socket);
    console.log("PASSED: Valid JWT connected successfully");
  } finally {
    socket.disconnect();
  }
}

async function testMissingToken() {
  console.log("\nTEST 2: Missing JWT");

  const socket = io(BASE_URL, {
    reconnection: false,
    timeout: 5000,
  });

  try {
    await waitForConnection(socket);
    throw new Error("Expected connection to be rejected");
  } catch (error) {
    assert.strictEqual(error.message, "Authentication required.");
    console.log("PASSED: Missing JWT rejected");
  } finally {
    socket.disconnect();
  }
}

async function testInvalidToken() {
  console.log("\nTEST 3: Invalid JWT");

  const socket = io(BASE_URL, {
    auth: { token: "invalid.jwt.token" },
    reconnection: false,
    timeout: 5000,
  });

  try {
    await waitForConnection(socket);
    throw new Error("Expected connection to be rejected");
  } catch (error) {
    assert.strictEqual(
      error.message,
      "Invalid or expired access token."
    );
    console.log("PASSED: Invalid JWT rejected");
  } finally {
    socket.disconnect();
  }
}

async function runTests() {
  try {
    console.log("Starting Socket.IO authentication tests...");

    const token = await getTestToken();

    await testValidToken(token);
    await testMissingToken();
    await testInvalidToken();

    console.log("\nALL SOCKET AUTH TESTS PASSED");
  } catch (error) {
    console.error("\nTEST FAILED:", error.message);
    process.exitCode = 1;
  }
}

runTests();
