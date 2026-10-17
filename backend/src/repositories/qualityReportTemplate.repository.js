const { pool } = require('../config/database');

// mysql2 doesn't auto-parse JSON columns (same convention as checklistTemplate.repository.js'
// dropdown_options) - every read parses layout_json back into an object.
function parseRow(row) {
  if (!row) return row;
  return { ...row, layout_json: typeof row.layout_json === 'string' ? JSON.parse(row.layout_json) : row.layout_json };
}

async function findAll({ machineId, reportType, activeOnly } = {}) {
  const conditions = ['1=1'];
  const params = {};
  if (machineId !== undefined) {
    conditions.push(machineId === null ? 'qrt.machine_id IS NULL' : 'qrt.machine_id = :machineId');
    if (machineId !== null) params.machineId = machineId;
  }
  if (reportType) {
    conditions.push('qrt.report_type = :reportType');
    params.reportType = reportType;
  }
  if (activeOnly) conditions.push('qrt.is_active = 1');
  const [rows] = await pool.query(
    `SELECT qrt.*, m.machine_code, m.machine_name
     FROM quality_report_templates qrt
     LEFT JOIN machines m ON m.id = qrt.machine_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY qrt.machine_id IS NULL, m.machine_code, qrt.id`,
    params
  );
  return rows.map(parseRow);
}

async function findById(id) {
  const [rows] = await pool.query(
    `SELECT qrt.*, m.machine_code, m.machine_name
     FROM quality_report_templates qrt
     LEFT JOIN machines m ON m.id = qrt.machine_id
     WHERE qrt.id = :id`,
    { id }
  );
  return parseRow(rows[0]) || null;
}

/** Machine-specific active template wins if one exists, else the one default (machine_id NULL)
 * active template - same tiering as qualityInspectionPlan.repository.js#findMatchingPlan. */
async function resolveTemplate(machineId, reportType) {
  if (machineId) {
    const [rows] = await pool.query(
      `SELECT * FROM quality_report_templates WHERE machine_id = :machineId AND report_type = :reportType AND is_active = 1 ORDER BY id DESC LIMIT 1`,
      { machineId, reportType }
    );
    if (rows[0]) return parseRow(rows[0]);
  }
  const [defaultRows] = await pool.query(
    `SELECT * FROM quality_report_templates WHERE machine_id IS NULL AND report_type = :reportType AND is_active = 1 ORDER BY id DESC LIMIT 1`,
    { reportType }
  );
  return parseRow(defaultRows[0]) || null;
}

async function create(data) {
  const [result] = await pool.query(
    `INSERT INTO quality_report_templates (machine_id, report_type, template_name, layout_json, is_active, created_by)
     VALUES (:machineId, :reportType, :templateName, :layoutJson, :isActive, :createdBy)`,
    {
      machineId: data.machineId ?? null,
      reportType: data.reportType,
      templateName: data.templateName,
      layoutJson: JSON.stringify(data.layoutJson),
      isActive: data.isActive ?? 1,
      createdBy: data.createdBy ?? null,
    }
  );
  return findById(result.insertId);
}

async function update(id, data, updatedBy) {
  await pool.query(
    `UPDATE quality_report_templates
     SET template_name = :templateName, layout_json = :layoutJson, is_active = :isActive, updated_by = :updatedBy
     WHERE id = :id`,
    {
      id,
      templateName: data.templateName,
      layoutJson: JSON.stringify(data.layoutJson),
      isActive: data.isActive ?? 1,
      updatedBy: updatedBy ?? null,
    }
  );
  return findById(id);
}

async function remove(id) {
  await pool.query(`DELETE FROM quality_report_templates WHERE id = :id`, { id });
}

module.exports = { findAll, findById, resolveTemplate, create, update, remove };
