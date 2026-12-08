const { z } = require('zod');

const createItemSchema = z.object({
  itemCode: z.string().min(1).max(50),
  thick: z.coerce.number().positive().optional().nullable(),
  width: z.coerce.number().positive().optional().nullable(),
  length: z.coerce.number().positive().optional().nullable(), // empty = coil / slit
  itemName: z.string().min(1).max(150),
  uom: z.string().max(20).optional().nullable(),
});

// itemCode + thick/width/length are immutable once created - not accepted on update, only the descriptive fields.
const updateItemSchema = z.object({
  itemName: z.string().min(1).max(150),
  uom: z.string().max(20).optional().nullable(),
  isActive: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
});

module.exports = { createItemSchema, updateItemSchema };
