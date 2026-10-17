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
 * (`payload.toString()`), so it's passed through as-is. Returns { fetched, matched } - fetched is
 * how many rows this pass pulled, matched is how many were actually well-formed and got marked
 * processed (see below) - loop() below needs both to decide whether to keep draining immediately
 * or back off.
 */
async function pollOnce() {
  try {
    const rows = await rawDataRepository.findUnprocessedBatch(BATCH_SIZE);
    if (!rows.length) return { fetched: 0, matched: 0 };

    const processedIds = [];
    for (const row of rows) {
      let matched = false;
      try {
        // false means row.json_data genuinely doesn't match the expected shape (bad JSON, or
        // fails mqttProductionMessageSchema) - left unprocessed (is_processed stays 0) instead of
        // marked done, so a format mismatch (e.g. something now writing a different payload shape
        // into raw_data) stays visible as a growing unprocessed count rather than silently
        // vanishing. Every other outcome (unknown device, no active run, a stale/duplicate
        // reading, or a reading actually applied) is a genuinely examined, well-formed message -
        // true - and gets marked processed same as before, since retrying it later would only
        // ever produce the identical no-op.
        matched = await mqttProductionService.processMessage(row.json_data);
      } catch (err) {
        // Reaching here means something genuinely unexpected happened (processMessage itself
        // swallows every ordinary failure) - logged, not rethrown, and left unprocessed so it can
        // be investigated rather than silently marked done.
        logger.error('Unhandled error while processing a raw_data record', { id: row.id, error: err.message, stack: err.stack });
      }
      if (matched) {
        processedIds.push(row.id);
      } else {
        logger.debug('raw_data record left unprocessed - payload did not match the expected format', { id: row.id });
      }
    }
    if (processedIds.length) await rawDataRepository.markProcessedBatch(processedIds);
    return { fetched: rows.length, matched: processedIds.length };
  } catch (err) {
    logger.error('Failed to poll raw_data for unprocessed records', { error: err.message });
    return { fetched: 0, matched: 0 };
  }
}

/**
 * Self-rescheduling loop - each pass is only queued once the previous one has fully finished
 * (never a fixed-clock setInterval racing ahead of slow work), and it drains a backlog as fast as
 * the DB and processMessage() allow: a full batch (fetched === BATCH_SIZE) that actually made
 * progress (matched > 0) means there's probably more real backlog waiting, so the next pass starts
 * immediately with no delay. Anything else - a short/empty batch, or a full batch where nothing
 * actually matched - backs off to IDLE_DELAY_MS instead. That `matched > 0` check matters once
 * unmatched rows stay unprocessed (see pollOnce): without it, a backlog of permanently
 * format-mismatched rows would keep coming back as a "full batch" forever and busy-loop the
 * poller at zero delay even though nothing is actually being drained.
 */
async function loop() {
  const { fetched, matched } = await pollOnce();
  if (!running) return; // stop() landed while this pass was in flight - don't queue another
  const delay = fetched >= BATCH_SIZE && matched > 0 ? 0 : IDLE_DELAY_MS;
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
