
const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",

    info: {
      title: "Queueless API",
      version: "1.0.0",
      description: `
        Queueless - Real-Time Online Queue Management System.

        This API allows customers to join queues, receive tokens,
        track queue positions and estimated waiting times.

        Administrators can create queues, process tokens,
        complete orders and manage queue operations.
      `,
      contact: {
        name: "Queueless Backend Team",
      },
    },

    servers: [
      {
        url:
          process.env.SWAGGER_SERVER_URL ||
          "http://localhost:5000",
        description: "Local development server",
      },
    ],

    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description:
            "Enter your JWT access token without the Bearer prefix.",
        },
      },
    },
  },

  // Automatically scan route and controller files
  apis: [
    "./src/routes/*.js",
    "./src/controllers/*.js",
  ],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
