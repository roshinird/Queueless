const BASE_URL = "http://localhost:5000/api";
const ADMIN_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2YjJjYjc3Y2U1NWI4YzNhMmRjZWZjN2MiLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3OTg0NTUxOTAsImV4cCI6MTc5ODQ1NjA5MH0.vlcvz0JuoJdBynHy96BkNByVbphVHYq-lWsuR57DUZk
";

async function getQueues() {
  try {
    const response = await fetch(`${BASE_URL}/queues`, {
      headers: {
        Authorization: `Bearer ${ADMIN_TOKEN}`
      }
    });

    const data = await response.json();

    console.log("HTTP Status:", response.status);
    console.log(JSON.stringify(data, null, 2));

  } catch (error) {
    console.error(error.message);
  }
}

getQueues();
