
/**
 * ISO-8601 week of a (local) date: weeks start Monday, week 1 is the week containing the year's
 * first Thursday. Returns the ISO week-year too - around New Year a date can belong to the
 * previous/next year's week (e.g. 2027-01-01 is week 53 of 2026), and using the week-year keeps
 * numbers unique across that boundary. weekStart is that week's Monday, 'YYYY-MM-DD'.
 */
function isoWeekInfo(now) {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - dayNum + 1);
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // Thursday of this week decides the week-year
  const weekYear = d.getUTCFullYear();
  const week = Math.ceil(((d - Date.UTC(weekYear, 0, 1)) / 86400000 + 1) / 7);
  return { weekYear, week, weekStart: monday.toISOString().slice(0, 10) };
}

/**
 * Generates the next Order No - one per uploaded production order (every line item in it shares
 * it) - as ORD-{YY}{WW}-{NNNN}: last two digits of the year, ISO week number, then a 4-digit
 * running number that restarts each week. E.g. the 1st order of week 48 of 2026 = ORD-2648-0001.
 * MUST be called with a connection already inside an open transaction: it locks the week's
 * counter row with SELECT ... FOR UPDATE so concurrent uploads never collide. The counter lives in
 * production_order_no_sequences, keyed by the week's Monday. Uses the server's current date,
 * independent of whatever Schedule Date the uploader picks.
 */
async function generateOrderNo(connection) {
  const { weekYear, week, weekStart } = isoWeekInfo(new Date());
  const dateStr = weekStart;
  const prefix = `ORD-${String(weekYear).slice(-2)}${String(week).padStart(2, '0')}`;

  await connection.query(
    `INSERT INTO production_order_no_sequences (sequence_date, last_number)
     VALUES (:sequenceDate, 0)
     ON DUPLICATE KEY UPDATE sequence_date = sequence_date`,
    { sequenceDate: dateStr }
  );

  const [rows] = await connection.query(
    `SELECT last_number FROM production_order_no_sequences WHERE sequence_date = :sequenceDate FOR UPDATE`,
    { sequenceDate: dateStr }
  );
  const nextNumber = (rows[0]?.last_number || 0) + 1;

  await connection.query(
    `UPDATE production_order_no_sequences SET last_number = :nextNumber WHERE sequence_date = :sequenceDate`,
    { nextNumber, sequenceDate: dateStr }
  );

  return `${prefix}-${String(nextNumber).padStart(4, '0')}`;
}

/**
 * Returns the next priority value: the previous order's priority + 1. Also locked with
 * SELECT ... FOR UPDATE on a single counter row so concurrent uploads never hand out the
 * same priority twice.
 */
async function generateNextPriority(connection) {
  const [rows] = await connection.query(
    `SELECT last_priority FROM production_order_priority_sequence WHERE id = 1 FOR UPDATE`
  );
  const nextPriority = (rows[0]?.last_priority || 0) + 1;
  await connection.query(`UPDATE production_order_priority_sequence SET last_priority = :nextPriority WHERE id = 1`, {
    nextPriority,
  });
  return nextPriority;
}

module.exports = { generateOrderNo, generateNextPriority };
