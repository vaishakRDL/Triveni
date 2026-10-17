const { z } = require('zod');

// shiftId is only a fallback now - each row's DAY SHIFT/NIGHT SHIFT section auto-resolves to a
// real shift via that shift's own Description (see shiftRepository.findByPeriodDescription),
// applied only when a period has no matching description yet.
const confirmImportSchema = z.object({
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'orderDate must be YYYY-MM-DD'),
  shiftId: z.number().int().positive().nullable().optional(),
});

module.exports = { confirmImportSchema };
