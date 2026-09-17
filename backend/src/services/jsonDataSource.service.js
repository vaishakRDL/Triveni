const rawDataRepository = require('../repositories/rawData.repository');
const mqttProductionService = require('./mqttProduction.service');
const env = require('../config/env');
const logger = require('../utils/logger');

// Configurable via JSON_DATA_SOURCE_IDLE_DELAY_MS / JSON_DATA_SOURCE_BATCH_SIZE - see env.js.
// IDLE_DELAY_MS: how long to idle once a poll comes back with fewer than BATCH_SIZE rows (i.e.
// caught up) before checking again - not used at all while there's a backlog, see loop() below.
// BATCH_SIZE: rows fetched per poll. Each row still costs its own processMessage() call
// (parse/validate/DB lookup), but every row in a batch shares one markProcessedBatch() round trip
// instead of one UPDATE each - see rawData.repository.js.
const { batchSize: BATCH_SIZE, idleDelayMs: IDLE_DELAY_MS } = env.jsonDataSource;

let pollTimer = null;
let running = false; // true from start() until stop() - checked before every reschedule so stop()
// called while a poll is still in flight can't have that poll queue up one more cycle behind it.

/**
 * One polling pass: pulls a batch of unprocessed raw_data rows and runs each one through the
 * exact same processMessage() MQTT messages go through (mqttProduction.service.js) - same
 * parse -> validate -> locate machine -> apply reading pipeline, no separate JSON code path to
 * drift out of sync with MQTT's. json_data is already the raw JSON string (TEXT column) - the
 * exact same shape mqttClient.service.js hands processMessage() from a live MQTT message
 * (`payload.toString()`), so it's passed through as-is. Returns how many rows this pass handled,
 * which loop() below uses to decide whether to keep draining immediately or back off.
 */
async function pollOnce() {
  try {
    const rows = await rawDataRepository.findUnprocessedBatch(BATCH_SIZE);
    if (!rows.length) return 0;

    const processedIds = [];
    for (const row of rows) {
      try {
        await mqttProductionService.processMessage(row.json_data);
      } catch (err) {
        // processMessage already swallows every ordinary failure itself (bad JSON, failed
        // validation, unknown device, stale reading) - reaching here means something genuinely
        // unexpected happened. Logged, not rethrown: one bad row must never stop the poller from
        // moving on to the rest of the batch.
        logger.error('Unhandled error while processing a raw_data record', { id: row.id, error: err.message, stack: err.stack });
      } finally {
        // Marked processed regardless of outcome - a row that failed validation is exactly as
        // "done" as an MQTT message that failed validation (see processMessage's own doc comment):
        // dropped after one attempt, not retried forever.
        processedIds.push(row.id);
      }
    }
    await rawDataRepository.markProcessedBatch(processedIds);
    return rows.length;
  } catch (err) {
    logger.error('Failed to poll raw_data for unprocessed records', { error: err.message });
    return 0;
  }
}

/**
 * Self-rescheduling loop - each pass is only queued once the previous one has fully finished
 * (never a fixed-clock setInterval racing ahead of slow work), and it drains a backlog as fast as
 * the DB and processMessage() allow: a full batch (rows.length === BATCH_SIZE) means there's
 * probably more waiting, so the next pass starts immediately with no delay; anything short of a
 * full batch (including zero) means it's caught up, so it backs off to IDLE_DELAY_MS instead of
 * hammering the DB with empty SELECTs. With thousands of backlogged rows this drains in
 * back-to-back BATCH_SIZE-row passes rather than being throttled to one small batch every tick
 * regardless of how much work is actually queued.
 */
async function loop() {
  const processedCount = await pollOnce();
  if (!running) return; // stop() landed while this pass was in flight - don't queue another
  const delay = processedCount >= BATCH_SIZE ? 0 : IDLE_DELAY_MS;
  pollTimer = setTimeout(loop, delay);
}

function start() {
  if (running) return;
  running = true;
  logger.info('JSON Data source started - polling raw_data for unprocessed records', { batchSize: BATCH_SIZE, idleDelayMs: IDLE_DELAY_MS });
  loop();
}

function stop() {
  if (!running) return;
  running = false;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  logger.info('JSON Data source stopped');
}

function isRunning() {
  return running;
}

module.exports = { start, stop, isRunning };
