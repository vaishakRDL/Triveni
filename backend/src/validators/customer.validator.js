const { z } = require('zod');

// Uppercase letters/digits/underscores/hyphens, same shape convention as Role Code (role.validator.js).
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{0,49}$/;

const createCustomerSchema = z.object({
  customerCode: z.string().regex(CODE_PATTERN, 'Customer Code must be uppercase letters, numbers, underscores or hyphens'),
  customerName: z.string().min(1).max(150),
  contactPerson: z.string().max(100).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().max(150).optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
});

// customerCode is immutable once created - not accepted on update, only the descriptive fields.
const updateCustomerSchema = z.object({
  customerName: z.string().min(1).max(150),
  contactPerson: z.string().max(100).optional().nullable(),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().max(150).optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable(),
  isActive: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
});

module.exports = { createCustomerSchema, updateCustomerSchema };
