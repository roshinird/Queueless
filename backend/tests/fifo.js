
const axios = require("axios");

const BASE_URL = "http://localhost:5000/api";

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const TOKEN_3_ID = process.env.TOKEN_3_ID;
const TOKEN_4_ID = process.env.TOKEN_4_ID;

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${ADMIN_TOKEN}`,
    "Content-Type": "application/json",
  },
});

async function run() {
  if (!ADMIN_TOKEN || !TOKEN_3_ID || !TOKEN_4_ID) {
    throw new Error("Set ADMIN_TOKEN, TOKEN_3_ID and TOKEN_4_ID first.");
  }

  // 1. Newer token must not be processed first.
  try {
    await api.patch(`/admin/tokens/${TOKEN_4_ID}/process`);
    throw new Error("FAIL: Newer Token 4 was processed first.");
  } catch (error) {
    if (error.message.startsWith("FAIL:")) throw error;
    if (error.response?.data?.message !==
        "Please process the oldest waiting token first") {
      throw error;
    }
    console.log("PASS: Token 4 rejected; FIFO enforced.");
  }

  // 2. Process oldest token.
  const start3 = await api.patch(
    `/admin/tokens/${TOKEN_3_ID}/process`
  );
  console.log("PASS: Token 3 processing:", start3.data.token.status);

  // 3. Complete Token 3.
  const complete3 = await api.patch(
    `/admin/tokens/${TOKEN_3_ID}/complete`
  );
  console.log("PASS: Token 3 completed:", complete3.data.token.status);

  // 4. Process Token 4.
  const start4 = await api.patch(
    `/admin/tokens/${TOKEN_4_ID}/process`
  );
  console.log("PASS: Token 4 processing:", start4.data.token.status);

  console.log("\nFIFO TEST PASSED");
}

run().catch((error) => {
  console.error(
    "FIFO TEST FAILED:",
    error.response?.data || error.message
  );
  process.exitCode = 1;
});
