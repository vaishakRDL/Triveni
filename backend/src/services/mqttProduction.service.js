const coilStockService = require('./coilStock.service');
const poDetailRepository = require('../repositories/poDetail.repository');
const machineRepository = require('../repositories/machine.repository');
const auditService = require('./audit.service');
const websocketService = require('./websocket.service');
const logger = require('../utils/logger');
const { reachesPlannedQty } = require('../utils/producedWeight');
const { mqttProductionMessageSchema } = require('../validators/mqttMessage.validator');

/**
 * Handles one raw MQTT message off the production topic - JSON.parse -> validate -> locate the
 * machine's active (RUNNING) production record by ID+SL_ID (device_id+slave_id) -> apply the
 * reading.
 * Deliberately never throws: every failure mode (bad JSON, missing fields, unknown device, no
 * active run, a stale/duplicate reading) is logged and swallowed so one bad message can never
 * take down the MQTT listener - see mqttClient.service.js, which calls this per message.
 *
 * Returns false only for the two genuine *format* problems (not valid JSON, or doesn't match
 * mqttProductionMessageSchema) - raw_data rows in that shape (e.g. from the HTTP ingest endpoint
 * accepting a different payload shape than this schema expects) are left unprocessed by
 * jsonDataSource.service.js's poller rather than marked done, so a format mismatch stays visible
 * instead of silently vanishing into "processed". Every other path - unknown device, no active
 * run, a stale/duplicate reading, or a reading actually applied - returns true: the message *was*
 * well-formed and genuinely examined, it just didn't need to change anything, and retrying it
 * later would produce the identical no-op every time.
 */
async function processMessage(rawMessage) {
  let parsed;
  try {
    parsed = JSON.parse(rawMessage);
  } catch (err) {
    logger.warn('MQTT production message is not valid JSON', { error: err.message, rawMessage: truncate(rawMessage) });
    return false;
  }

  const result = mqttProductionMessageSchema.safeParse(parsed);
  if (!result.success) {
    logger.warn('MQTT production message failed validation', {
      errors: result.error.flatten().fieldErrors,
      payload: parsed,
    });
    return false;
  }

  const { ID: deviceId, SL_ID: slaveId, DATE: date, TIME: time, value: prodQty } = result.data;
  const logCtx = { deviceId, slaveId, date, time, prodQty };

  const activeRow = await poDetailRepository.findActiveByDeviceSlave({ deviceId, slaveId });
  if (!activeRow) {
    const machine = await machineRepository.findByDeviceSlave(deviceId, slaveId);
    if (!machine) {
      logger.warn('MQTT production message references an unknown ID/SL_ID (device_id/slave_id) - ignored', logCtx);
    } else {
      logger.info('MQTT production message received but nothing is currently RUNNING on this machine - ignored', {
        ...logCtx,
        machineCode: machine.machine_code,
      });
    }
    return true;
  }

  const wasApplied = await poDetailRepository.applyMqttProducedQty({
    id: activeRow.id,
    prodQty,
    complete: reachesPlannedQty(activeRow, prodQty),
  });
  if (!wasApplied) {
    // prodQty didn't advance past what's already stored (an exact duplicate, a stale/out-of-order
    // reading, or the row already completed between the lookup above and this update) - this is
    // exactly the idempotent no-op path, not an error.
    logger.debug('MQTT production reading ignored (duplicate or stale - not newer than current produced_qty)', {
      ...logCtx,
      machinePlanningId: activeRow.id,
      currentProducedQty: activeRow.produced_qty,
    });
    return true;
  }

  // A reading that completes (or changes) the line moves coil consumption with it.
  await coilStockService.syncLineConsumptionSafe(activeRow.id);
  const updated = await poDetailRepository.findById(activeRow.id);
  const justCompleted = updated.production_status === 'COMPLETED' && activeRow.production_status === 'RUNNING';

  logger.info('MQTT production reading applied', {
    ...logCtx,
    machinePlanningId: activeRow.id,
    orderId: activeRow.order_id,
    previousProducedQty: activeRow.produced_qty,
    plannedQty: activeRow.quantity,
    completed: justCompleted,
  });

  await auditService.record({
    action: 'UPDATE',
    module: 'machine_planning',
    recordId: activeRow.id,
    oldValue: { produced_qty: activeRow.produced_qty, production_status: activeRow.production_status },
    newValue: { produced_qty: updated.produced_qty, production_status: updated.production_status },
    remarks: `Updated via MQTT (Device ${deviceId} / Slave ${slaveId}, device timestamp ${date} ${time})`,
  });

  websocketService.emitProductionUpdate(updated);

  if (justCompleted) {
    logger.info('Production completed via MQTT', {
      machinePlanningId: activeRow.id,
      orderId: activeRow.order_id,
      producedQty: updated.produced_qty,
      plannedQty: activeRow.quantity,
      productionEndAt: updated.production_end_at,
    });
  }

  return true;
}

function truncate(str, max = 500) {
  const s = String(str);
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

module.exports = { processMessage };
