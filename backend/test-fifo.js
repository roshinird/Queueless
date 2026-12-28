
const axios = require("axios");

const BASE_URL = process.env.TEST_API_URL;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const TOKEN_3_ID = process.env.TOKEN_3_ID;
const TOKEN_4_ID = process.env.TOKEN_4_ID;

async function run() {
  // Environment safety
  if (process.env.NODE_ENV === "production") {
    throw new Error("FIFO test cannot run in production.");
  }

  if (!BASE_URL || !ADMIN_TOKEN || !TOKEN_3_ID || !TOKEN_4_ID) {
    throw new Error(
      "Set TEST_API_URL, ADMIN_TOKEN, TOKEN_3_ID and TOKEN_4_ID."
    );
  }

  // Restrict test execution to localhost.
  let parsedUrl;

  try {
    parsedUrl = new URL(BASE_URL);
  } catch {
    throw new Error("Invalid TEST_API_URL.");
  }

  const allowedHosts = ["localhost", "127.0.0.1", "::1"];

  if (!allowedHosts.includes(parsedUrl.hostname)) {
    throw new Error(
      "FIFO test is restricted to localhost."
    );
  }

  if (TOKEN_3_ID === TOKEN_4_ID) {
    throw new Error("Both token IDs must be different.");
  }

  const api = axios.create({
    baseURL: BASE_URL,
    timeout: 10000,
    headers: {
      Authorization: `Bearer ${ADMIN_TOKEN}`,
      "Content-Type": "application/json",
    },
  });

  try {
    // 1. Newer token must be rejected.
    let newerTokenRejected = false;

    try {
      await api.patch(`/admin/tokens/${TOKEN_4_ID}/process`);
    } catch (error) {
      if (
        error.response?.data?.message !==
        "Please process the oldest waiting token first"
      ) {
        throw error;
      }

      newerTokenRejected = true;
    }

    if (!newerTokenRejected) {
      throw new Error(
        "FIFO violation: newer token was processed."
      );
    }

    console.log("PASS: FIFO restriction enforced.");

    // 2. Process oldest token.
    const start3 = await api.patch(
      `/admin/tokens/${TOKEN_3_ID}/process`
    );

    if (start3.data.token.status !== "PROCESSING") {
      throw new Error("Token 3 did not enter PROCESSING.");
    }

    console.log("PASS: Token 3 processing.");

    // 3. Complete oldest token.
    const complete3 = await api.patch(
      `/admin/tokens/${TOKEN_3_ID}/complete`
    );

    if (complete3.data.token.status !== "COMPLETED") {
      throw new Error("Token 3 was not completed.");
    }

    console.log("PASS: Token 3 completed.");

    // 4. Process next token.
    const start4 = await api.patch(
      `/admin/tokens/${TOKEN_4_ID}/process`
    );

    if (start4.data.token.status !== "PROCESSING") {
      throw new Error("Token 4 did not enter PROCESSING.");
    }

    console.log("PASS: Token 4 processing.");

    console.log("\nFIFO TEST PASSED");
  } catch (error) {
    console.error(
      "\nFIFO TEST FAILED:",
      error.response?.data || error.message
    );

    process.exitCode = 1;
  }
}

run();
