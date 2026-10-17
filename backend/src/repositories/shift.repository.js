const { pool } = require('../config/database');

async function findAll({ activeOnly = false } = {}) {
  const where = activeOnly ? 'WHERE is_active = 1' : '';
  const [rows] = await pool.query(`SELECT * FROM shifts ${where} ORDER BY start_time`);
  return rows;
}

async function findById(id, connection = pool) {
  const [rows] = await connection.query(`SELECT * FROM shifts WHERE id = :id`, { id });
  return rows[0] || null;
}

async function create(data) {
  const [result] = await pool.query(
    `INSERT INTO shifts (shift_code, shift_name, description, start_time, end_time, crosses_midnight, break_duration_minutes, total_working_hours)
     VALUES (:shiftCode, :shiftName, :description, :startTime, :endTime, :crossesMidnight, :breakDurationMinutes, :totalWorkingHours)`,
    { ...data, description: data.description ?? null }
  );
  return findById(result.insertId);
}

async function update(id, data) {
  await pool.query(
    `UPDATE shifts SET shift_name = :shiftName, description = :description, start_time = :startTime, end_time = :endTime,
      crosses_midnight = :crossesMidnight, break_duration_minutes = :breakDurationMinutes,
      total_working_hours = :totalWorkingHours, is_active = :isActive
     WHERE id = :id`,
    { id, ...data, description: data.description ?? null }
  );
  return findById(id);
}

/** First active shift whose description mentions "day"/"night" (case/whitespace-insensitive
 * substring match, not an exact enum - a planner might write "Day Shift" or just "Day") - used by
 * poExcelImport.service.js#confirmImport to auto-resolve a Production Order import's DAY SHIFT/
 * NIGHT SHIFT sections without asking per upload. Returns null if no shift has been labeled that
 * way yet, which the caller treats as "nothing to auto-match", not an error. */
async function findByPeriodDescription(period) {
  const [rows] = await pool.query(
    `SELECT * FROM shifts WHERE is_active = 1 AND LOWER(TRIM(description)) LIKE :pattern ORDER BY id LIMIT 1`,
    { pattern: `%${period.toLowerCase()}%` }
  );
  return rows[0] || null;
}

module.exports = { findAll, findById, create, update, findByPeriodDescription };
