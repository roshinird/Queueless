
const axios = require("axios");

const BASE_URL = "http://localhost:5000/api";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const TOKEN_ID = process.env.TOKEN_ID;

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${ADMIN_TOKEN}`,
  },
  validateStatus: () => true,
});

async function runTest(name, callback) {
  try {
    await callback();
    console.log(`✅ PASS: ${name}`);
  } catch (error) {
    console.log(`❌ FAIL: ${name}`);
    console.log(error.message);
  }
}

async function main() {
  if (!ADMIN_TOKEN || !TOKEN_ID) {
    console.error("Provide ADMIN_TOKEN and TOKEN_ID");
    process.exitCode = 1;
    return;
  }

  await runTest("Skip valid token", async () => {
    const response = await api.patch(
      `/admin/tokens/${TOKEN_ID}/skip`
    );

    if (response.status !== 200) {
      throw new Error(
        `Expected 200, received ${response.status}: ${
          JSON.stringify(response.data)
        }`
      );
    }

    if (response.data.token.status !== "SKIPPED") {
      throw new Error("Token status is not SKIPPED");
    }

    console.log("Token ID:", response.data.token._id);
    console.log("Status:", response.data.token.status);
  });

  await runTest("Reject already skipped token", async () => {
    const response = await api.patch(
      `/admin/tokens/${TOKEN_ID}/skip`
    );

    if (response.status !== 400) {
      throw new Error(
        `Expected 400, received ${response.status}`
      );
    }
  });

  await runTest("Reject invalid token ID", async () => {
    const response = await api.patch(
      "/admin/tokens/invalid-id/skip"
    );

    if (response.status !== 400) {
      throw new Error(
        `Expected 400, received ${response.status}`
      );
    }
  });

  await runTest("Reject unauthenticated request", async () => {
    const response = await axios.patch(
      `${BASE_URL}/admin/tokens/${TOKEN_ID}/skip`,
      {},
      { validateStatus: () => true }
    );

    if (response.status !== 401) {
      throw new Error(
        `Expected 401, received ${response.status}`
      );
    }
  });
}

main().catch(console.error);
