
const axios = require("axios");
const { io } = require("socket.io-client");

const BASE_URL = "http://localhost:5000";
const QUEUE_ID = "6b2cb9b678447c186ef5eebc";

const ADMIN = {
  email: "AdminB@example.com",
  password: process.env.TEST_ADMIN_PASSWORD,
};

const CUSTOMER = {
  email: "queueless.test@example.com",
  password: process.env.TEST_CUSTOMER_PASSWORD,
};

const LOGIN_ENDPOINT = "/api/auth/login";
const TOKEN_JOIN_ENDPOINT = `/api/tokens/${QUEUE_ID}/join`;

let adminSocket;
let customerSocket;

function extractAccessToken(data) {
  const token =
    data?.accessToken ||
    data?.token ||
    data?.data?.accessToken ||
    data?.data?.token ||
    data?.data?.access_token;

  if (!token) {
    throw new Error(
      "Login response did not contain a recognizable access token."
    );
  }

  return token;
}

async function login(credentials) {
  if (!credentials.password) {
    throw new Error(
      "Set TEST_ADMIN_PASSWORD and TEST_CUSTOMER_PASSWORD environment variables."
    );
  }

  const response = await axios.post(
    `${BASE_URL}${LOGIN_ENDPOINT}`,
    credentials
  );

  return extractAccessToken(response.data);
}

function connectSocket(token, label) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      auth: { token },
      reconnection: false,
      timeout: 10000,
    });

    const timeout = setTimeout(() => {
      socket.disconnect();
      reject(new Error(`${label} socket connection timed out.`));
    }, 12000);

    socket.once("connect", () => {
      clearTimeout(timeout);
      console.log(`${label} socket connected.`);
      resolve(socket);
    });

    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      socket.disconnect();
      reject(new Error(`${label} socket connection failed: ${error.message}`));
    });
  });
}

function joinQueue(socket, queueId, label) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`${label} queue join acknowledgement timed out.`));
    }, 10000);

    socket.emit("queue:join", { queueId }, (response) => {
      clearTimeout(timeout);

      if (!response?.success) {
        reject(
          new Error(
            `${label} could not join queue: ${
              response?.message || "Unknown error"
            }`
          )
        );
        return;
      }

      console.log(`${label} joined queue room.`);
      resolve(response);
    });
  });
}

async function createCustomerToken(customerToken) {
  const response = await axios.post(
    `${BASE_URL}${TOKEN_JOIN_ENDPOINT}`,
    {},
    {
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
    }
  );

  console.log("Customer token creation API succeeded.");
  return response.data;
}

async function waitForEvent(socket, eventName, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for ${eventName}.`));
    }, timeoutMs);

    function handler(data) {
      clearTimeout(timeout);
      resolve(data);
    }

    socket.once(eventName, handler);
  });
}

async function main() {
  try {
    console.log("Logging in admin and customer...");

    const adminToken = await login(ADMIN);
    const customerToken = await login(CUSTOMER);

    console.log("Connecting Socket.IO clients...");

    adminSocket = await connectSocket(adminToken, "Admin");
    customerSocket = await connectSocket(customerToken, "Customer");

    // Admin must join the queue room before the token is created.
    await joinQueue(adminSocket, QUEUE_ID, "Admin");

    // Listen before creating the token to avoid missing the event.
    const tokenCreatedEvent = waitForEvent(
      adminSocket,
      "token:created"
    );

    // Create the customer's active token through the real API.
    await createCustomerToken(customerToken);

    // Verify that the admin receives the token-created event.
    const eventData = await tokenCreatedEvent;

    console.log("\nSUCCESS: Admin received token:created.");
    console.log("Event data:", eventData);

    // The customer can join only after their active token exists.
    await joinQueue(customerSocket, QUEUE_ID, "Customer");

    console.log("\nCUSTOMER QUEUE ROOM AUTHORIZATION: PASSED");
    console.log("TOKEN CREATED EVENT DELIVERY: PASSED");
  } catch (error) {
    console.error("\nTEST FAILED:", error.message);

    if (error.response) {
      console.error("HTTP status:", error.response.status);
      console.error("API response:", error.response.data);
    }

    process.exitCode = 1;
  } finally {
    if (adminSocket) adminSocket.disconnect();
    if (customerSocket) customerSocket.disconnect();
  }
}

main();
