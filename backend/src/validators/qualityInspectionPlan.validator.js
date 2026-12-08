const { z } = require('zod');

const PARAMETER_CATEGORIES = [
  'DIMENSION',
  'WEIGHT',
  'SURFACE_FINISH',
  'VISUAL',
  'HARDNESS',
  'COLOR',
  'THREAD_CHECK',
  'FUNCTIONAL_TEST',
  'CUSTOM',
];

const parameterSchema = z.object({
  id: z.number().int().positive().optional(),
  parameterName: z.string().min(1).max(150),
  parameterCategory: z.enum(PARAMETER_CATEGORIES),
  specification: z.string().max(200).nullable().optional(),
  tolerance: z.string().max(100).nullable().optional(),
  unitOfMeasure: z.string().max(30).nullable().optional(),
  isMandatory: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
});

// '' / undefined from the form both mean "not set" - normalized to null before validation.
const blankToNull = (v) => (v === '' || v === undefined ? null : v);

const qualityInspectionPlanSchema = z
  .object({
    // A plan's scope decides where it sits in qualityInspectionPlan.repository.js#findMatchingPlan's
    // priority order:
    //   customerId + itemCode -> Customer + Item (tier 1)
    //   itemCode only         -> Item only       (tier 2)
    //   neither               -> General         (tier 3, the common fallback for any lot)
    // A customer without an item isn't a matching tier, so it's rejected below.
    customerId: z.preprocess(blankToNull, z.coerce.number().int().positive().nullable()),
    itemCode: z.preprocess(
      (v) => blankToNull(typeof v === 'string' ? v.trim() : v),
      z.string().min(1).max(100).nullable()
    ),
    planName: z.string().min(1).max(150),
  // No longer chosen in the UI - one plan serves both FPI and LPI (see
  // qualityInspectionPlan.repository.js#findMatchingPlan). Defaults to 'FINAL' when omitted.
    inspectionType: z.enum(['INCOMING', 'IN_PROCESS', 'FINAL', 'FPI']).default('FINAL'),
    sampleSize: z.number().int().positive().optional(),
    isActive: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
    parameters: z.array(parameterSchema).min(1, 'At least one parameter is required'),
  })
  .refine((d) => !d.customerId || !!d.itemCode, {
    message: 'Pick an item for a customer-specific plan, or clear the customer to make it an Item-only or General plan',
    path: ['itemCode'],
  });

module.exports = { qualityInspectionPlanSchema, PARAMETER_CATEGORIES };
