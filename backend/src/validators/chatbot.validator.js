const { z } = require('zod');

const askSchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(1000, 'Question is too long (max 1000 characters)'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(8000),
      })
    )
    .max(20)
    .optional()
    .default([]),
});

module.exports = { askSchema };
