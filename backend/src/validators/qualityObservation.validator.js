const { z } = require('zod');

const raiseObservationSchema = z.object({
  machinePlanningId: z.number().int().positive().nullable().optional(),
  machineId: z.number().int().positive().optional(),
  itemCode: z.string().max(100).nullable().optional(),
  customerName: z.string().max(150).nullable().optional(),
  defectCatalogId: z.number().int().positive().nullable().optional(),
  observationDetails: z.string().min(1).max(1000),
  severity: z.enum(['CRITICAL', 'MAJOR', 'MINOR']),
  quantityAffected: z.number().nonnegative().nullable().optional(),
  correctiveAction: z.string().max(500).nullable().optional(),
  responsibleUserId: z.number().int().positive().nullable().optional(),
});

const transitionStatusSchema = z.object({
  toStatus: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  remarks: z.string().max(300).nullable().optional(),
});

const correctiveActionSchema = z.object({
  correctiveAction: z.string().min(1).max(500),
});

module.exports = { raiseObservationSchema, transitionStatusSchema, correctiveActionSchema };
