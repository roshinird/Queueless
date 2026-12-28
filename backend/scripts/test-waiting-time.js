
const axios = require("axios");

const BASE_URL = "http://localhost:5000/api";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const QUEUE_ID = process.env.QUEUE_ID;

if (!ADMIN_TOKEN || !QUEUE_ID) {
  console.error("Set ADMIN_TOKEN and QUEUE_ID first.");
  process.exit(1);
}

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    Authorization: `Bearer ${ADMIN_TOKEN}`,
  },
});

async function run() {
  try {
    console.log("\nWAITING-TIME VERIFICATION");
    console.log("========================");

    const response = await api.get(
      `/admin/tokens/queue/${QUEUE_ID}`
    );

    const data = response.data;

    console.log("\nAPI RESPONSE:");
    console.log(JSON.stringify(data, null, 2));

    const tokens = data.tokens;

    if (!Array.isArray(tokens)) {
      console.log(
        "\nCould not find a tokens array in the response."
      );
      console.log("Inspect the response structure above.");
      return;
    }

    const waitingTokens = tokens
      .filter(token => token.status === "WAITING")
      .sort((a, b) =>
        new Date(a.joinedAt) - new Date(b.joinedAt)
      );

    console.log("\nWAITING TOKEN ESTIMATES");
    console.log("----------------------");

    waitingTokens.forEach((token, index) => {
      console.log({
        position: index + 1,
        tokenNumber: token.tokenNumber,
        estimatedWaitingTime: token.estimatedWaitingTime,
        status: token.status,
      });
    });

    console.log("\nINITIAL WAITING-TIME INSPECTION COMPLETE");

  } catch (error) {
    console.error(
      "\nTEST FAILED:",
      error.response?.data || error.message
    );
    process.exitCode = 1;
  }
}

run();
