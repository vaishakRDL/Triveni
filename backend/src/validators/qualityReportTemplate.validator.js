const { z } = require('zod');
const { SECTION_TYPES, FIELD_SOURCES } = require('../services/qualityReportFields');

const fieldSchema = z.object({
  label: z.string().min(1).max(100),
  source: z.enum(Object.keys(FIELD_SOURCES)),
});

const sectionSchema = z
  .object({
    type: z.enum(SECTION_TYPES),
    title: z.string().max(150).optional(),
    columns: z.number().int().min(1).max(4).optional(),
    fields: z.array(fieldSchema).optional(),
    checks: z.array(z.string().min(1).max(100)).optional(),
    labels: z.array(z.string().min(1).max(100)).optional(),
    label: z.string().max(100).optional(),
    source: z.enum(Object.keys(FIELD_SOURCES)).optional(),
    unit: z.string().max(20).optional(),
    // unitTable/unitSubpointGrid/unitValueGrid/unitCheckGrid - see qualityReportFields.js
    units: z.array(z.string().min(1).max(40)).optional(),
    metrics: z.array(z.string().min(1).max(40)).optional(),
    rowCount: z.number().int().min(1).max(50).optional(),
    totalRowLabel: z.string().max(100).optional(),
    subpoints: z.array(z.string().min(1).max(40)).optional(),
    rows: z.array(z.string().min(1).max(100)).optional(),
  })
  .refine((s) => s.type !== 'fieldGrid' || (s.fields && s.fields.length > 0), {
    message: 'fieldGrid sections need at least one field',
  })
  .refine((s) => s.type !== 'highlightValue' || !!s.source, { message: 'highlightValue needs a source' })
  .refine((s) => s.type !== 'remarks' || !!s.source, { message: 'remarks section needs a source' })
  .refine((s) => s.type !== 'unitTable' || (s.units?.length && s.metrics?.length && s.rowCount), {
    message: 'unitTable needs units, metrics and a rowCount',
  })
  .refine((s) => s.type !== 'unitSubpointGrid' || (s.units?.length && s.subpoints?.length && s.rows?.length), {
    message: 'unitSubpointGrid needs units, subpoints and rows',
  })
  .refine((s) => s.type !== 'unitValueGrid' || (s.units?.length && s.rows?.length), {
    message: 'unitValueGrid needs units and rows',
  })
  .refine((s) => s.type !== 'unitCheckGrid' || (s.units?.length && s.checks?.length), {
    message: 'unitCheckGrid needs units and checks',
  });

const layoutJsonSchema = z.object({
  letterhead: z
    .object({
      companyName: z.string().max(150).optional(),
      tagline: z.string().max(200).optional(),
      certification: z.string().max(150).optional(),
    })
    .optional(),
  title: z.string().min(1).max(200),
  // Wide grouped-unit tables (e.g. CTL/Shearing's packet grid) need the extra horizontal room -
  // portrait stays the default so every existing template is unaffected.
  pageLayout: z.enum(['portrait', 'landscape']).optional(),
  sections: z.array(sectionSchema).min(1),
});

const reportTemplateSchema = z.object({
  machineId: z.number().int().positive().nullable().optional(),
  reportType: z.enum(['INSPECTION_REPORT', 'FPI_REPORT']).default('INSPECTION_REPORT'),
  templateName: z.string().min(1).max(150),
  layoutJson: layoutJsonSchema,
  isActive: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
});

const previewSchema = z.object({
  machineId: z.number().int().positive().nullable().optional(),
  layoutJson: layoutJsonSchema,
});

module.exports = { reportTemplateSchema, layoutJsonSchema, previewSchema };
