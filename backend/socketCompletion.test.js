
const axios = require("axios");
const { io } = require("socket.io-client");

const BASE_URL = "http://localhost:5000";
const QUEUE_ID = "6b2cb9b678447c186ef5eebc";

const ADMIN_EMAIL = "AdminB@example.com";
const CUSTOMER_EMAIL = "queueless.test@example.com";

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function login(email, password) {
  const response = await axios.post(
    `${BASE_URL}/api/auth/login`,
    { email, password }
  );

  const data = response.data;
  const token =
    data.token ||
    data.accessToken ||
    data.data?.token ||
    data.data?.accessToken;

  if (!token) {
    throw new Error(`JWT not found for ${email}`);
  }

  return token;
}

function connectSocket(token, label) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      auth: { token },
      reconnection: false,
      timeout: 10000,
    });

    socket.once("connect", () => {
      console.log(`${label} socket connected.`);
      resolve(socket);
    });

    socket.once("connect_error", (error) => {
      reject(error);
    });
  });
}

function waitForEvent(socket, eventName, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, listener);
      reject(new Error(`Timed out waiting for ${eventName}`));
    }, timeoutMs);

    const listener = (payload) => {
      clearTimeout(timer);
      resolve(payload);
    };

    socket.once(eventName, listener);
  });
}

async function joinQueue(socket) {
  return new Promise((resolve, reject) => {
    socket.emit(
      "queue:join",
      { queueId: QUEUE_ID },
      (response) => {
        if (response?.success === false) {
          reject(new Error(JSON.stringify(response)));
        } else {
          resolve(response);
        }
      }
    );

    setTimeout(() => resolve(), 2000);
  });
}

async function main() {
  let adminSocket;
  let customerSocket;

  try {
    console.log("\nLogging in...");

    const [adminJWT, customerJWT] = await Promise.all([
      login(ADMIN_EMAIL, process.env.TEST_ADMIN_PASSWORD),
      login(CUSTOMER_EMAIL, process.env.TEST_CUSTOMER_PASSWORD),
    ]);

    console.log("Both logins passed.");

    adminSocket = await connectSocket(adminJWT, "Admin");
    customerSocket = await connectSocket(customerJWT, "Customer");

    await Promise.all([
      joinQueue(adminSocket),
      joinQueue(customerSocket),
    ]);

    console.log("Both clients joined the queue room.");

    console.log("\nFinding customer's active token...");

    const response = await axios.get(
      `${BASE_URL}/api/admin/tokens/queue/${QUEUE_ID}`,
      {
        headers: {
          Authorization: `Bearer ${adminJWT}`,
        },
      }
    );

    const tokens =
      response.data.tokens ||
      response.data.data?.tokens ||
      [];

    const token = tokens.find((item) => {
      const customerId =
        typeof item.customer === "object"
          ? item.customer._id
          : item.customer;

      return (
        String(customerId) &&
        (item.status === "WAITING" ||
          item.status === "PROCESSING") &&
        item.status !== "COMPLETED"
      );
    });

    if (!token) {
      throw new Error(
        "No active token found. Join the queue with the customer first."
      );
    }

    console.log("Found token:", token.tokenNumber);
    console.log("Token ID:", token._id);
    console.log("Current status:", token.status);

    if (token.status === "WAITING") {
      console.log("\nStarting token processing...");

      await axios.patch(
        `${BASE_URL}/api/admin/tokens/${token._id}/process`,
        {},
        {
          headers: {
            Authorization: `Bearer ${adminJWT}`,
          },
        }
      );

      console.log("Token processing started.");
    }

    console.log("\nListening for token:completed...");

    const eventPromise = waitForEvent(
      customerSocket,
      "token:completed"
    );

    console.log("Calling Complete Token API...");

    const completeResponse = await axios.patch(
      `${BASE_URL}/api/admin/tokens/${token._id}/complete`,
      {},
      {
        headers: {
          Authorization: `Bearer ${adminJWT}`,
        },
      }
    );

    console.log("Completion API:", completeResponse.status);

    const eventPayload = await eventPromise;

    console.log("\nSOCKET EVENT RECEIVED!");
    console.log("Event: token:completed");
    console.log("Payload:", JSON.stringify(eventPayload, null, 2));

    if (
      String(eventPayload.token?._id) !== String(token._id)
    ) {
      throw new Error("Received event for an unexpected token.");
    }

    if (eventPayload.token.status !== "COMPLETED") {
      throw new Error("Event token status is not COMPLETED.");
    }

    console.log("\nPASS: Customer received token:completed.");
    console.log("PASS: Completed token ID matches.");
  } catch (error) {
    console.error("\nTEST FAILED:", error.message);

    if (error.response) {
      console.error("HTTP status:", error.response.status);
      console.error("API response:", error.response.data);
    }

    process.exitCode = 1;
  } finally {
    adminSocket?.disconnect();
    customerSocket?.disconnect();
  }
}

main();
