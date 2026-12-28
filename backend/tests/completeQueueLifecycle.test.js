
require("dotenv").config({ override: true });
const assert = require("node:assert/strict");

const BASE_URL = process.env.TEST_API_URL || "http://localhost:5000/api";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const CUSTOMER_EMAIL = process.env.TEST_USER_EMAIL;
const CUSTOMER_PASSWORD = process.env.TEST_USER_PASSWORD;
const QUEUE_ID = process.env.TEST_QUEUE_ID;

console.log("API URL:", BASE_URL);
console.log("Admin email loaded:", ADMIN_EMAIL);
console.log("Admin password loaded:", Boolean(ADMIN_PASSWORD));
console.log("Customer email loaded:", CUSTOMER_EMAIL);
console.log("Customer password loaded:", Boolean(CUSTOMER_PASSWORD));

async function request(path, method = "GET", body, token) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      `${method} ${path} failed (${response.status}): ${JSON.stringify(data)}`
    );
  }

  return data;
}

function getToken(data) {
  return (
    data.token ||
    data.accessToken ||
    data.data?.token ||
    data.data?.accessToken
  );
}

// Find the actual token record without assuming one fixed response shape.
function getRecord(data) {
  let current = data;

  for (let i = 0; i < 5 && current; i++) {
    if (
      current._id ||
      current.id ||
      current.tokenId ||
      current.tokenNumber !== undefined
    ) {
      return current;
    }

    if (current.data) {
      current = current.data;
    } else if (current.token && typeof current.token === "object") {
      current = current.token;
    } else if (current.tokenRecord) {
      current = current.tokenRecord;
    } else if (current.result) {
      current = current.result;
    } else {
      break;
    }
  }

  return current;
}

function getId(record) {
  return (
    record?._id ||
    record?.id ||
    record?.tokenId ||
    record?.token?._id ||
    record?.token?.id
  );
}

function getStatus(record) {
  return String(record?.status || "").toUpperCase();
}

async function login(email, password) {
  const data = await request("/auth/login", "POST", {
    email,
    password
  });

  const token = getToken(data);

  assert.ok(token, `No JWT returned for ${email}`);

  console.log(`Login successful: ${email}`);
  return token;
}

async function joinQueue(customerToken, customerLabel) {
  const response = await request(
    `/tokens/${QUEUE_ID}/join`,
    "POST",
    {},
    customerToken
  );

  const record = getRecord(response);
  const id = getId(record);

  if (!id) {
    console.log(`${customerLabel} JOIN RESPONSE:`);
    console.log(JSON.stringify(response, null, 2));
    throw new Error(`Could not identify ${customerLabel} token ID`);
  }

  return record;
}

async function main() {
  assert.ok(ADMIN_EMAIL && ADMIN_PASSWORD, "Missing admin credentials in .env");
  assert.ok(
    CUSTOMER_EMAIL && CUSTOMER_PASSWORD,
    "Missing test customer credentials in .env"
  );
  assert.ok(QUEUE_ID, "Add TEST_QUEUE_ID to your .env");

  console.log("\n=== QUEUELESS LIFECYCLE TEST ===");

  // 1. Authenticate admin and first customer.
  const adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const customer1Token = await login(CUSTOMER_EMAIL, CUSTOMER_PASSWORD);

  console.log("PASS: Admin and first customer logged in");

  // 2. Register a temporary second customer.
  const suffix = Date.now();
  const secondEmail = `queueless.lifecycle.${suffix}@example.com`;
  const secondPassword = `Test-${suffix}-Q!`;

  await request("/auth/register", "POST", {
    fullName: `Lifecycle Test ${suffix}`,
    email: secondEmail,
    password: secondPassword
  });

  const customer2Token = await login(secondEmail, secondPassword);

  console.log("PASS: Temporary second customer registered and logged in");

  // 3. Both customers join the same queue.
  const firstJoin = await joinQueue(customer1Token, "first");
  const secondJoin = await joinQueue(customer2Token, "second");

  const firstId = getId(firstJoin);
  const secondId = getId(secondJoin);

  assert.ok(firstId, "Could not identify first token");
  assert.ok(secondId, "Could not identify second token");

  assert.ok(
    Number(secondJoin.tokenNumber) > Number(firstJoin.tokenNumber),
    `Second token number (${secondJoin.tokenNumber}) should be greater than first (${firstJoin.tokenNumber})`
  );

  console.log(
    `PASS: Customers joined; token numbers ${firstJoin.tokenNumber} then ${secondJoin.tokenNumber}`
  );

  // 4. Start processing the first token.
  const firstProcessingResponse = await request(
    `/admin/tokens/${firstId}/process`,
    "PATCH",
    {},
    adminToken
  );

  const firstProcessing = getRecord(firstProcessingResponse);

  assert.equal(
    getStatus(firstProcessing),
    "PROCESSING",
    "First token should enter PROCESSING"
  );

  console.log("PASS: First token entered PROCESSING");

  // 5. Complete the first token.
  const firstCompletedResponse = await request(
    `/admin/tokens/${firstId}/complete`,
    "PATCH",
    {},
    adminToken
  );

  const firstCompleted = getRecord(firstCompletedResponse);

  assert.equal(
    getStatus(firstCompleted),
    "COMPLETED",
    "First token should enter COMPLETED"
  );

  console.log("PASS: First token entered COMPLETED");

  // 6. Start processing the second token.
  const secondProcessingResponse = await request(
    `/admin/tokens/${secondId}/process`,
    "PATCH",
    {},
    adminToken
  );

  const secondProcessing = getRecord(secondProcessingResponse);

  assert.equal(
    getStatus(secondProcessing),
    "PROCESSING",
    "Second token should enter PROCESSING"
  );

  console.log("PASS: Second token entered PROCESSING after the first completed");

  // 7. Complete the second token.
  const secondCompletedResponse = await request(
    `/admin/tokens/${secondId}/complete`,
    "PATCH",
    {},
    adminToken
  );

  const secondCompleted = getRecord(secondCompletedResponse);

  assert.equal(
    getStatus(secondCompleted),
    "COMPLETED",
    "Second token should enter COMPLETED"
  );

  console.log("PASS: Second token entered COMPLETED");

  console.log("\nALL LIFECYCLE CHECKS PASSED");
  console.log("Temporary second customer:", secondEmail);
}

main().catch(error => {
  console.error("\nLIFECYCLE TEST FAILED");
  console.error(error.message);
  process.exitCode = 1;
});
