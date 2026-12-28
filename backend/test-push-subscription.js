const BASE_URL = "http://localhost:5000/api/user";

const TOKEN = process.env.TEST_USER_TOKEN;

const testEndpoint =
  `https://example.com/push-test/${Date.now()}`;

const subscription = {
  endpoint: testEndpoint,
  keys: {
    p256dh: "test-p256dh-key",
    auth: "test-auth-key",
  },
};

async function runTest(name, callback) {
  console.log(`\nTEST: ${name}`);

  try {
    await callback();
  } catch (error) {
    console.error("FAILED:", error.message);
  }
}

async function request(method, path, body, token = TOKEN) {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function main() {
  if (!TOKEN) {
    console.error(
      "Missing TEST_USER_TOKEN environment variable."
    );
    process.exitCode = 1;
    return;
  }

  let subscriptionId;

  await runTest("Register push subscription", async () => {
    const response = await request(
      "POST",
      "/push-subscription",
      { subscription }
    );

    const data = await response.json();

    console.log("HTTP:", response.status);
    console.log(data);

    if (response.status !== 201) {
      throw new Error("Subscription registration failed");
    }

    subscriptionId = data.subscriptionId;
  });

  await runTest("Register same subscription again", async () => {
    const response = await request(
      "POST",
      "/push-subscription",
      { subscription }
    );

    const data = await response.json();

    console.log("HTTP:", response.status);
    console.log(data);

    if (response.status !== 201) {
      throw new Error("Subscription update failed");
    }

    if (data.subscriptionId !== subscriptionId) {
      throw new Error("Duplicate subscription was created");
    }
  });

  await runTest("Deactivate subscription", async () => {
    const response = await request(
      "DELETE",
      "/push-subscription",
      { endpoint: testEndpoint }
    );

    const data = await response.json();

    console.log("HTTP:", response.status);
    console.log(data);

    if (response.status !== 200) {
      throw new Error("Subscription deactivation failed");
    }
  });

  await runTest("Reject unauthorized request", async () => {
    const response = await request(
      "POST",
      "/push-subscription",
      { subscription },
      null
    );

    const data = await response.json();

    console.log("HTTP:", response.status);
    console.log(data);

    if (response.status !== 401) {
      throw new Error("Unauthorized request was not rejected");
    }
  });

  console.log("\nPush subscription API tests finished.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});