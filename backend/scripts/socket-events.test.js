const { io } = require("socket.io-client");

const SERVER_URL = process.env.SERVER_URL || "http://localhost:5000";

const eventsToTest = [
  "token:created",
  "token:cancelled",
  "token:processing",
  "token:completed",
  "token:skipped",
  "queue:position_updated",
];

console.log("\n========== QUEUELESS SOCKET EVENT TEST ==========\n");

console.log("Server:", SERVER_URL);

console.log("\nEvents to verify:");

eventsToTest.forEach((event, index) => {
  console.log(`${index + 1}. ${event}`);
});

console.log("\n=================================================\n");