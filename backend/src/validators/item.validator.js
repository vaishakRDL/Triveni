const { z } = require('zod');

const createItemSchema = z.object({
  itemCode: z.string().min(1).max(50),
  size: z.string().max(50).optional().nullable(),
  itemName: z.string().min(1).max(150),
  uom: z.string().max(20).optional().nullable(),
});

// itemCode + size are immutable once created - not accepted on update, only the descriptive fields.
const updateItemSchema = z.object({
  itemName: z.string().min(1).max(150),
  uom: z.string().max(20).optional().nullable(),
  isActive: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
});

module.exports = { createItemSchema, updateItemSchema };
