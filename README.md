# Queueless
# Queueless — Real-Time Online Queue Management System

A real-time online queue management system that allows customers to join queues remotely, receive tokens, track their live queue position, and receive notifications when their turn begins and when their service is completed.

Administrators can create and manage queues, process customer tokens, and monitor queue activity.

**Repository:** https://github.com/roshinird/Queueless

---

## 1. Project Overview

Queueless aims to reduce physical waiting times and improve the customer service experience through real-time queue management.

### Core Features

**Customer**
- Register and log in securely.
- Join available queues remotely.
- Receive a unique token number.
- View active tokens.
- Track live queue position.
- View estimated waiting time.
- Cancel an active token.
- View token history.
- Receive browser push notifications.

**Administrator**
- Access the admin dashboard.
- Create and manage queues.
- Update queue information.
- Pause, resume, activate, and close queues.
- View tokens belonging to managed queues.
- Process, complete, and skip tokens.
- Clear waiting tokens from queues.

**Real-Time Features**
- Live queue position updates.
- Real-time token status changes.
- Socket.IO communication.
- Browser push notifications.

### Development Phases

The project is divided into two development phases:

1. **Backend Development** — Core implementation completed.
2. **Frontend Development** — Pending development and integration.

This repository currently contains the backend implementation. The frontend is the next development phase.

---

## 2. Technology Stack

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | Backend framework |
| MongoDB Atlas | Database |
| Mongoose | MongoDB object modeling |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Socket.IO | Real-time communication |
| Redis | Redis connection and supporting backend operations |
| ioredis | Redis client |
| Web Push | Browser push notifications |
| VAPID | Push notification authentication |
| Zod | Request validation |
| Swagger | API documentation |
| Helmet | HTTP security headers |
| CORS | Cross-origin resource sharing |
| dotenv | Environment configuration |

### Planned Frontend

| Technology | Purpose |
|---|---|
| React | UI development |
| Vite | Frontend build tool |
| Tailwind CSS | Styling |
| Shadcn/UI | UI components |
| Zustand | State management |
| Axios | HTTP requests |
| Socket.IO Client | Real-time communication |

---

## 3. Repository Structure

The following represents the backend architecture overview:

```
Queueless/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js
│   │   │   ├── db.js
│   │   │   ├── redis.js
│   │   │   └── swagger.js
│   │   │
│   │   ├── middleware/
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Queue.js
│   │   │   ├── Token.js
│   │   │   ├── Notification.js
│   │   │   └── PushSubscription.js
│   │   │
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── queue.controller.js
│   │   │   ├── token.controller.js
│   │   │   └── adminToken.controller.js
│   │   │
│   │   ├── routes/
│   │   │   ├── health.routes.js
│   │   │   ├── auth.routes.js
│   │   │   ├── admin.routes.js
│   │   │   ├── user.routes.js
│   │   │   ├── queueRoutes.js
│   │   │   └── token.routes.js
│   │   │
│   │   ├── services/
│   │   ├── sockets/
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── scripts/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
└── README.md
```

This is an architectural overview, not an exhaustive listing of every repository file.

---

## 4. Prerequisites

Before running the backend, install:

- Node.js
- npm
- Git
- MongoDB Atlas account or another MongoDB deployment supporting transactions
- Redis server or hosted Redis instance

---

## 5. Backend Installation and Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/roshinird/Queueless.git
cd Queueless
```

### Step 2: Navigate to Backend

```bash
cd backend
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Configure Environment Variables

Create a `.env` file inside the `backend/` directory.

Use the following configuration:

```env
# Application
NODE_ENV=development
PORT=5000

# MongoDB
MONGODB_URI=your_mongodb_connection_string

# Authentication
JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=1d

# Redis
REDIS_URL=redis://localhost:6379

# Frontend
CLIENT_URL=http://localhost:5173

# Swagger
SWAGGER_SERVER_URL=http://localhost:5000

# Web Push / VAPID
VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
VAPID_SUBJECT=mailto:admin@queueless.local
```

### Environment Variable Reference

| Variable | Description | Required |
|---|---|---|
| NODE_ENV | Application environment | No |
| PORT | Backend server port | Yes |
| MONGODB_URI | MongoDB connection string | Yes |
| JWT_SECRET | JWT signing secret | Yes |
| JWT_EXPIRES_IN | JWT expiration duration | No |
| REDIS_URL | Redis connection URL | Yes for successful Redis startup |
| CLIENT_URL | Allowed frontend origin | No |
| SWAGGER_SERVER_URL | Swagger server URL | No |
| VAPID_PUBLIC_KEY | Public VAPID key | Required for push service |
| VAPID_PRIVATE_KEY | Private VAPID key | Required for push service |
| VAPID_SUBJECT | VAPID contact identifier | Required for push service |

**Important configuration details:**

- PORT, JWT_SECRET, and MONGODB_URI are validated as required by src/config/env.js.
- NODE_ENV defaults to development.
- PORT defaults to 5000 if its configured value is falsy.
- JWT_EXPIRES_IN defaults to 1d.
- CLIENT_URL defaults to http://localhost:5173.
- SWAGGER_SERVER_URL defaults to http://localhost:5000.
- The Redis client in src/config/redis.js connects using REDIS_URL.
- Although the environment configuration also exports REDIS_HOST, REDIS_PORT, and REDIS_PASSWORD, the current Redis client does not use those values.
- The push notification service checks for all three VAPID variables and throws an error if any are missing when that service is loaded.

Never commit actual environment secrets or credentials to GitHub.

### Step 5: Start the Backend

Development:

```bash
npm run dev
```

Production:

```bash
npm start
```

Backend base URL:

```
http://localhost:5000
```

---

## 6. Backend Startup Architecture

The backend startup sequence is handled by:

```
src/server.js
```

The application follows this startup process:

1. Load and validate environment configuration.
2. Import the Express application.
3. Create an HTTP server using Express.
4. Initialize Socket.IO on the HTTP server.
5. Connect to MongoDB.
6. Verify Redis connectivity using redis.ping().
7. Start the HTTP server only after successful MongoDB and Redis checks.

Redis must return:

```
PONG
```

If MongoDB connection or Redis health verification fails, the server startup is aborted. The Redis connection is closed before the process exits.

### Server Architecture

```
                 HTTP Server
                      |
             Express Application
                      |
          -------------------------
          |           |           |
        REST API   Middleware   Swagger
          |
       MongoDB
          |
       Redis

          Socket.IO
              |
       Real-Time Events
```

Socket.IO and Express share the same HTTP server and port.

---

## 7. API Documentation

### Base URL

```
http://localhost:5000
```

### Swagger Documentation

After starting the backend, access:

```
http://localhost:5000/api-docs
```

Swagger is configured using:

- swagger-jsdoc
- swagger-ui-express
- OpenAPI 3.0

It automatically scans:

```
src/routes/*.js
src/controllers/*.js
```

The Swagger server URL is configurable through:

```env
SWAGGER_SERVER_URL=http://localhost:5000
```

Swagger supports JWT Bearer authentication.

Use the Authorize option in Swagger to provide an access token.

---

## 8. API Routes

The Express application mounts the following route groups:

| Route Prefix | Module |
|---|---|
| /api/health | Health routes |
| /api/auth | Authentication routes |
| /api/admin | Administrator routes |
| /api/user | Customer routes |
| /api/queues | Queue routes |
| /api/tokens | Token routes |

### 8.1 Health and Authentication

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health/ | Backend health check |
| POST | /api/auth/register | Register a customer |
| POST | /api/auth/login | Authenticate a user |
| GET | /api/auth/me | Get authenticated user information |

#### Registration

```http
POST /api/auth/register
```

Request body:

```json
{
  "fullName": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

Registration behavior:

- Passwords are hashed using bcryptjs.
- Public registration creates a regular customer account.
- Registration does not return an authentication token.

#### Login

```http
POST /api/auth/login
```

Request body:

```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

A successful login returns an access token and user information.

The JWT contains:

- userId
- role

Token expiration is configured through:

```env
JWT_EXPIRES_IN=1d
```

### 8.2 Authentication Header

Protected HTTP requests must include:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

The authentication middleware verifies the JWT and attaches user information to the request, including:

- User ID
- Name
- Email
- Role
- Account status

Inactive or suspended accounts are denied access.

### 8.3 Admin Dashboard and Token Management

The following endpoints require administrator authorization.

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/admin/dashboard | Admin dashboard |
| GET | /api/admin/tokens/queue/:queueId | Retrieve queue tokens |
| PATCH | /api/admin/tokens/:tokenId/process | Start processing |
| PATCH | /api/admin/tokens/:tokenId/complete | Complete token |
| PATCH | /api/admin/tokens/:tokenId/skip | Skip token |

### 8.4 Queue Management

Queue management endpoints require administrator access.

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/queues/ | List queues |
| GET | /api/queues/:id | Get queue details |
| POST | /api/queues/ | Create queue |
| PATCH | /api/queues/:id | Update queue |
| PATCH | /api/queues/:id/pause | Pause queue |
| PATCH | /api/queues/:id/resume | Resume queue |
| PATCH | /api/queues/:id/close | Close queue |
| PATCH | /api/queues/:id/activate | Activate queue |
| DELETE | /api/queues/:id/clear | Clear waiting tokens |

#### Create Queue Example

```http
POST /api/queues/
```

Request body:

```json
{
  "name": "General Service",
  "description": "General customer service queue",
  "queueCode": "GEN01",
  "averageServiceTime": 5,
  "maxQueueCapacity": 100
}
```

Default values:

- Average service time: 5 minutes.
- Maximum queue capacity: 100.

**Important:** The current queue-list endpoint is administrator-protected. A separate public/customer queue discovery endpoint has not been confirmed.

### 8.5 Customer APIs

These endpoints require an authenticated customer account.

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/user/dashboard | Customer dashboard |
| GET | /api/tokens/active | Get active tokens |
| GET | /api/tokens/history | Get token history |
| POST | /api/tokens/:queueId/join | Join a queue |
| PATCH | /api/tokens/:tokenId/cancel | Cancel a token |
| GET | /api/tokens/:tokenId | Get token details |

Token history supports pagination:

```
?page=1&limit=10
```

The administrator queue-token listing also supports pagination.

### 8.6 Push Subscription APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/user/push-subscription | Save or update browser subscription |
| DELETE | /api/user/push-subscription | Remove browser subscription |

Both endpoints require authentication.

---

## 9. Queue and Token Business Logic

### Queue Status

Queues support:

- active
- paused
- closed

### Token Lifecycle

Normal token lifecycle:

```
WAITING → PROCESSING → COMPLETED
```

Additional terminal statuses:

- CANCELLED
- SKIPPED

### Business Rules

1. A customer can have only one active token per queue.
2. Only one token can be in the PROCESSING state per queue.
3. Tokens follow FIFO (First In, First Out).
4. Queue capacity counts both waiting and processing tokens.
5. Clearing a queue cancels waiting tokens while preserving their history.
6. A queue cannot be cleared while a token is being processed.
7. Queue positions and estimated waiting times are recalculated when relevant queue changes occur.

### Estimated Waiting Time

Waiting time estimation considers:

- Average service time.
- Elapsed processing time.
- Number of waiting tokens ahead.

The frontend should always use the latest server-provided queue position and estimated waiting time.

---

## 10. Real-Time Communication — Socket.IO

Queueless uses Socket.IO for live queue updates.

The Socket.IO server is initialized on the same HTTP server as Express.

### Installation

The React frontend should install the client:

```bash
npm install socket.io-client
```

### Establish a Socket Connection

```javascript
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  auth: {
    token: jwtToken
  }
});
```

Alternatively, the backend supports a Bearer authorization handshake header.

### Socket Authentication

The backend:

1. Verifies the JWT.
2. Retrieves the associated user.
3. Checks whether the account is active.
4. Joins the user to their personal room.
5. Joins administrators to the admin room.

Automatically assigned rooms:

```
user:<userId>
admins
```

### Join a Queue Room

```javascript
socket.emit(
  "queue:join",
  { queueId: "QUEUE_ID" },
  (response) => {
    console.log(response);
  }
);
```

### Leave a Queue Room

```javascript
socket.emit(
  "queue:leave",
  { queueId: "QUEUE_ID" },
  (response) => {
    console.log(response);
  }
);
```

### Room Authorization

The backend enforces the following restrictions:

- Administrators can join rooms for queues they own.
- Customers can join a queue room only if they have a WAITING or PROCESSING token in that queue.

Queue room naming:

```
queue:<queueId>
```

### Server Events

| Event | Description |
|---|---|
| token:created | A new token is created |
| token:cancelled | A token is cancelled |
| token:processing | A token starts processing |
| token:completed | A token is completed |
| token:skipped | A token is skipped |
| queue:position_updated | Queue position or waiting time changes |

### Queue Position Update

The queue:position_updated event includes information such as:

- Queue ID
- Token ID
- Token number
- Token status
- Position
- Estimated waiting time
- Joined time

### Socket Error Handling

Socket acknowledgements can return:

```json
{
  "success": false,
  "message": "Error description"
}
```

Some errors may also be emitted through:

```
socket:error
```

The frontend should handle:

- Connection errors.
- Authentication failures.
- Room subscription failures.
- Unexpected disconnections.
- Reconnection and data refresh.

**Important:** Socket broadcast failure does not roll back a database operation that has already committed. The frontend should refresh data through the REST API when reconnecting or recovering from missed events.

---

## 11. Browser Push Notifications

Queueless supports browser push notifications using:

- web-push
- VAPID authentication
- MongoDB subscription storage
- MongoDB notification records

### Required Environment Variables

```env
VAPID_PUBLIC_KEY=your_public_key
VAPID_PRIVATE_KEY=your_private_key
VAPID_SUBJECT=mailto:admin@queueless.local
```

All three variables are required by the push notification service.

### Frontend Responsibilities

The frontend must:

1. Request browser notification permission.
2. Register a service worker.
3. Obtain a browser push subscription using the VAPID public key.
4. Send the subscription to the backend.
5. Handle incoming notifications through the service worker.

A service worker is necessary for browser push handling. Its implementation and exact file location should be verified during frontend development.

### Save a Browser Subscription

```http
POST /api/user/push-subscription
```

Request body:

```json
{
  "subscription": {
    "endpoint": "PUSH_ENDPOINT",
    "keys": {
      "p256dh": "PUBLIC_KEY",
      "auth": "AUTH_KEY"
    }
  }
}
```

The backend validates and saves or updates the browser subscription.

Subscription information includes:

- User
- Endpoint
- Encryption keys
- User agent
- Active status
- Last used time

### Remove a Browser Subscription

```http
DELETE /api/user/push-subscription
```

Request body:

```json
{
  "endpoint": "PUSH_ENDPOINT"
}
```

### Notification Types

| Notification Type | Description |
|---|---|
| ORDER_PROCESSING | Customer's token begins processing |
| ORDER_COMPLETED | Customer's service is completed |

Example notification payload:

```json
{
  "title": "Your turn has started!",
  "body": "Your token is now being processed.",
  "type": "ORDER_PROCESSING",
  "tokenId": "TOKEN_ID",
  "queueId": "QUEUE_ID"
}
```

### Notification Delivery Logic

The push notification service:

1. Creates or retrieves a notification record using the token ID and notification type.
2. Avoids resending notifications already marked SENT.
3. Retrieves all active push subscriptions for the customer.
4. Sends notifications to active browser subscriptions.
5. Updates subscription usage information after successful delivery.
6. Deactivates expired subscriptions when the push provider returns HTTP 404 or 410.
7. Updates the notification delivery status.

### Notification Delivery Status

Supported statuses:

- PENDING
- SENT
- FAILED

If at least one subscription receives the notification successfully, the notification is marked SENT.

If there are no active subscriptions, or all delivery attempts fail, the notification is marked FAILED.

The notification record also tracks delivery-related information such as sent time and error message.

**Important implementation details:**

- Notifications marked SENT are not sent again by the current service.
- Notifications with no active subscriptions are marked FAILED.
- The shown service does not automatically retry failed notifications.
- Notification records are stored in MongoDB.
- A customer-facing notification listing or mark-as-read API has not been confirmed.

---

## 12. Database Models

The backend contains the following primary models:

| Model | Responsibility |
|---|---|
| User | Customer and administrator accounts |
| Queue | Queue configuration and status |
| Token | Customer queue tokens and lifecycle |
| Notification | Notification records and delivery status |
| PushSubscription | Browser push subscription information |

### Database Constraints

The backend uses database constraints and validation for important rules, including:

- Unique user email.
- Unique queue code.
- Unique token number within a queue.
- One active token per customer per queue.
- One processing token per queue.

---

## 13. Middleware, Validation and Error Handling

### Middleware

The Express application uses:

- Helmet for security headers.
- CORS configured through CLIENT_URL.
- express.json() for JSON request bodies.
- express.urlencoded() for URL-encoded request bodies.

CORS is configured to allow the frontend origin and credentials.

### Validation

Zod is used to validate important request data, including:

- Registration.
- Login.
- Queue creation.
- Queue updates.

Invalid requests return HTTP 400 with validation information.

### Global Error Handling

The application includes:

- A global 404 handler for unmatched routes.
- Centralized error handling.
- MongoDB duplicate-key handling.
- Mongoose validation error handling.
- Invalid MongoDB ObjectId handling.
- Invalid JSON request body handling.

### Common HTTP Status Codes

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request or validation failure |
| 401 | Authentication required or invalid |
| 403 | Access forbidden |
| 404 | Resource not found |
| 409 | Resource conflict |
| 500 | Internal server error |

During development, error responses may include the error name.

---

## 14. Security

The backend implements the following security measures:

- Helmet security headers.
- CORS origin restriction.
- JWT-based authentication.
- Role-based authorization.
- Password hashing using bcryptjs.
- Zod request validation.
- Socket.IO JWT authentication.
- Socket room access validation.
- Centralized error handling.
- MongoDB error handling.

The frontend must never expose:

- MongoDB credentials.
- Redis credentials.
- JWT signing secret.
- VAPID private key.

Only the VAPID public key should be available to the browser when creating push subscriptions.

---

## 15. Available NPM Scripts

The backend currently provides the following scripts:

| Command | Description |
|---|---|
| npm start | Start the production server |
| npm run dev | Start the development server using Nodemon |
| npm run check:socket-auth | Check Socket.IO authentication |
| npm run check:socket-rooms | Check Socket.IO room authorization |
| npm run list:socket-events | List Socket.IO events |
| npm run check:push | Check push subscription functionality |
| npm run monitor:socket-delivery | Monitor Socket.IO delivery |

---

## 16. Frontend Development Guide

The frontend is the next development phase.

It should be developed independently using React and Vite and then integrated with the existing backend.

### Suggested Frontend Structure

```
frontend/
│
├── public/
│   └── service-worker.js
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── layouts/
│   ├── services/
│   │   ├── api.js
│   │   └── socket.js
│   ├── store/
│   ├── hooks/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
│
├── package.json
└── vite.config.js
```

This is a suggested frontend structure, not an existing directory in the backend repository.

### Recommended Frontend Pages

**Customer Interface**

- Registration.
- Login.
- Customer dashboard.
- Queue discovery.
- Queue details.
- Join queue.
- Active token tracking.
- Token history.
- Notifications.
- Account settings.

**Administrator Interface**

- Admin login.
- Admin dashboard.
- Queue management.
- Create and edit queue.
- Queue monitoring.
- Token processing.
- Token completion.
- Token skipping.
- Queue pause and resume.
- Queue activation and closure.

Some pages depend on backend capabilities that still need verification, particularly customer queue discovery and notification history.

### Axios Integration

Install Axios in the frontend:

```bash
npm install axios
```

Suggested API configuration:

```javascript
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json"
  }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
```

The final token storage strategy should be reviewed as part of frontend security implementation.

### Zustand State Management

Zustand can manage:

- Authentication state.
- User information.
- JWT token.
- User role.
- Queue information.
- Active token.
- Queue position.
- Estimated waiting time.
- Admin dashboard data.
- Notification state.

### Socket.IO Client Integration

Install:

```bash
npm install socket.io-client
```

Use the authenticated JWT to establish the connection.

The frontend should:

- Connect to the backend using the authenticated JWT.
- Subscribe to the appropriate queue room.
- Listen for token lifecycle events.
- Update queue position in real time.
- Update estimated waiting time.
- Handle reconnection.
- Refresh data through HTTP APIs when necessary.
- Disconnect cleanly when the user logs out or leaves the relevant application context.

---

## 17. Known Backend Gaps and Items to Verify

The following items should be reviewed before or during frontend integration.

| Item | Current finding | Required action |
|---|---|---|
| Customer queue discovery | /api/queues/ is admin-protected | Implement or confirm a customer-accessible queue listing API |
| Notification center | Notification records exist, but listing and mark-as-read endpoints are not confirmed | Add endpoints if required |
| Admin customer details | Admin token controller reportedly populates name and email, while User schema uses fullName | Verify the populated field |
| Admin provisioning | Public registration creates regular users only | Document or implement a trusted admin provisioning process |
| Admin dashboard statistics | Dashboard endpoint reportedly returns a welcome response rather than detailed statistics | Verify and expand if required |
| Service worker | Push service exists, but browser service worker implementation needs verification | Implement and test service worker |
| Redis configuration | Redis client uses REDIS_URL | Keep deployment configuration consistent |
| VAPID configuration | Push service requires all three VAPID variables | Configure them before enabling push |
| MongoDB transactions | Deployment must support transactions | Verify replica-set configuration |
| API response structures | Exact response schemas need endpoint-level verification | Use actual API responses during frontend integration |

These are integration findings based on the code and documentation reviewed so far. They should not be interpreted as proof that the functionality is absent from every file in the repository.

---

## 18. Frontend Handover Checklist

The frontend developer should follow this order:

1. Pull the latest code from the GitHub main branch.
2. Navigate to the backend/ directory.
3. Install backend dependencies using npm install.
4. Configure the backend .env file.
5. Start MongoDB and Redis.
6. Start the backend using npm run dev.
7. Open the Swagger documentation.
8. Test registration and login.
9. Verify customer and administrator authorization.
10. Review queue and token API responses.
11. Build the React and Vite frontend.
12. Configure Axios for HTTP communication.
13. Implement authentication and role-based navigation.
14. Integrate Socket.IO.
15. Implement browser push notifications and the service worker.
16. Test complete customer and administrator workflows.

### Important Integration Rules

- Treat the backend as the source of truth.
- Do not assume queue positions or estimated waiting times remain fixed.
- Use Socket.IO for real-time updates.
- Use REST APIs to retrieve authoritative data.
- Respect backend role-based authorization.
- Handle expired JWTs and socket disconnections.
- Do not assume an undocumented endpoint exists.
- Keep frontend and backend environment variables separate.

---

## 19. Current Development Status

| Phase | Status |
|---|---|
| Backend core development | Completed |
| Backend configuration | Implemented |
| Authentication | Implemented |
| Queue management | Implemented |
| Token management | Implemented |
| Socket.IO integration | Implemented |
| Push notification service | Implemented |
| Backend documentation | Prepared |
| Frontend development | Pending |
| Frontend-backend integration | Pending |
| End-to-end testing | Pending |

---

## 20. Final Notes

Queueless is currently at the backend-to-frontend handover stage.

The next development phase is to build the React frontend and integrate it with the existing backend APIs, Socket.IO events, and browser push notification system.

This README provides the setup instructions, backend architecture overview, API route reference, real-time communication details, and frontend integration guidance.

For implementation-specific details, refer to the actual backend source code and Swagger documentation. If an endpoint, response field, or event payload differs from this document, the running backend implementation should be treated as the source of truth.

**Project:** Queueless
**Repository:** https://github.com/roshinird/Queueless
**Architecture:** Backend + Frontend
**Backend:** Core implementation completed
**Frontend:** Pending development
