const { z } = require('zod');

// shiftId is only a fallback now - each row's DAY SHIFT/NIGHT SHIFT section auto-resolves to a
// real shift via that shift's own Description (see shiftRepository.findByPeriodDescription),
// applied only when a period has no matching description yet.
const confirmImportSchema = z.object({
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'orderDate must be YYYY-MM-DD'),
  shiftId: z.number().int().positive().nullable().optional(),
  // Which staged valid rows to import (indexes into the 'valid' row view). Omitted = all of them.
  selection: z
    .object({
      mode: z.enum(['only', 'except']),
      rowIndexes: z.array(z.number().int().nonnegative()).max(100000),
    })
    .optional(),
});

// Alternative to uploading an Excel file - fetches the plan from the external Production Plan
// API for one date instead (see poExcelImport.service.js#fetchExternalPlan). The API has no
// concept of shift - it's selected by the user at confirm time (confirmImportSchema above).
const fetchExternalPlanSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
});

module.exports = { confirmImportSchema, fetchExternalPlanSchema };
