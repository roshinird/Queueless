
const { z } = require("zod");

// Create queue validation
const createQueueSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Queue name must contain at least 3 characters")
    .max(100, "Queue name cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional(),

  queueCode: z
    .string()
    .trim()
    .min(2, "Queue code must contain at least 2 characters")
    .max(10, "Queue code cannot exceed 10 characters")
    .regex(
      /^[A-Za-z0-9-]+$/,
      "Queue code can only contain letters, numbers, and hyphens"
    )
    .transform((value) => value.toUpperCase()),

  averageServiceTime: z
    .number()
    .int()
    .min(1, "Average service time must be at least 1 minute")
    .max(240, "Average service time cannot exceed 240 minutes")
    .optional(),

  maxQueueCapacity: z
    .number()
    .int()
    .min(1, "Queue capacity must be at least 1")
    .optional(),
});

// Update queue validation
const updateQueueSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Queue name must contain at least 3 characters")
      .max(100, "Queue name cannot exceed 100 characters")
      .optional(),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional(),

    queueCode: z
      .string()
      .trim()
      .min(2, "Queue code must contain at least 2 characters")
      .max(10, "Queue code cannot exceed 10 characters")
      .regex(
        /^[A-Za-z0-9-]+$/,
        "Queue code can only contain letters, numbers, and hyphens"
      )
      .transform((value) => value.toUpperCase())
      .optional(),

    averageServiceTime: z
      .number()
      .int()
      .min(1, "Average service time must be at least 1 minute")
      .max(240, "Average service time cannot exceed 240 minutes")
      .optional(),

    maxQueueCapacity: z
      .number()
      .int()
      .min(1, "Queue capacity must be at least 1")
      .optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required for an update",
  });

module.exports = {
  createQueueSchema,
  updateQueueSchema,
};
