const env = require('../config/env');
const logger = require('../utils/logger');
const { httpPost, isCertError } = require('../utils/httpGet');
const qualityInspectionRepository = require('../repositories/qualityInspection.repository');
const auditService = require('./audit.service');

/**
 * Reports a line item's produced quantity to the external scheduling software once its Last Piece
 * inspection is released to inventory:
 *
 *   POST {PRODUCED_QTY_API_URL}/{division}
 *   { UniqueID, LineId, orderNo, machine, priority, customer, item, quantity, coilNo, division, Thick, Width, Length, LotNo, producedQty }
 *
 * Outbox pattern: the release transaction sets ext_sync_status = PENDING (markReleased), and this
 * service sends it afterwards - so the API is never inside the stock transaction, a failure here
 * can never undo or block a release, and nothing is lost if the server stops before sending.
 * Exactly-once on our side: every send first wins an atomic claim (claimExternalSync), and a SENT
 * report is never claimable again, so a double-click, the background retry and a manual retry can
 * never post the same report twice. Failures are retried in the background up to
 * PRODUCED_QTY_API_MAX_AUTO_ATTEMPTS, and can always be retried by hand from the inspection screen.
 */

function asApiId(value) {
  if (value == null || value === '') return null;
  return /^\d+$/.test(String(value)) ? Number(value) : value;
}

function asDim(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Builds the request body from the inspection's own snapshot + its machine_planning line. */
function buildPayload(inspection, lot) {
  const orderNoRaw = lot?.source_order_no ?? lot?.order_no ?? inspection.order_no;
  const orderNo = orderNoRaw != null && /^\d+$/.test(String(orderNoRaw).trim()) ? Number(orderNoRaw) : orderNoRaw;
  const plannedQty = lot?.quantity ?? null;
  return {
    // The source line's own ids, stored verbatim at import (machine_planning.ext_unique_id /
    // ext_line_id). Sent back as numbers when they arrived as digits, as the API returns them.
    // null for lines that didn't come from the Production Order API (Excel uploads).
    UniqueID: asApiId(lot?.ext_unique_id),
    LineId: asApiId(lot?.ext_line_id),
    orderNo,
    machine: inspection.machine_code,
    priority: lot?.priority ?? null,
    customer: lot?.customer_name ?? inspection.customer_name ?? null,
    item: lot?.item_code ?? inspection.item_code,
    quantity: plannedQty != null ? String(Number(plannedQty)) : null,
    coilNo: lot?.coil_no ?? inspection.coil_no ?? null,
    division: lot?.division ?? null,
    // Dimensions as separate numbers (mm), mirroring the Production Order API; Length null = coil / slit.
    Thick: asDim(lot ? lot.thick : inspection.thick),
    Width: asDim(lot ? lot.width : inspection.width),
    Length: asDim(lot ? lot.length : inspection.length),
    LotNo: lot?.lot_no ?? inspection.lot_no,
    // What was actually inwarded to Finished Goods stock - the accepted sheets / slits.
    producedQty: Number(inspection.quantity_accepted) || 0,
  };
}

/** The external API answers { success, message } like its GET sibling; anything 2xx without an
 * explicit success:false counts as accepted. */
function interpretResponse(response) {
  let body = null;
  try {
    body = JSON.parse(response.body);
  } catch {
    // non-JSON body - judged on HTTP status alone
  }
  const ok = response.status >= 200 && response.status < 300 && !(body && (body.success === false || body.Success === false));
  const message = body?.message || body?.Message || null;
  return { ok, message };
}

/**
 * Sends one inspection's report if it's due and nobody else is sending it. Never throws - returns
 * the resulting status ('SENT' | 'FAILED' | 'PENDING' | 'SKIPPED' | 'DISABLED'), so callers (the release
 * endpoint, the retry loop) can't be broken by the external system.
 */
/** The PRODUCED_QTY_API_ENABLED feature flag. */
function isEnabled() {
  return env.producedQtyApi.enabled;
}

async function syncInspection(inspectionId, { trigger = 'release' } = {}) {
  try {
    if (!isEnabled()) return 'DISABLED';
    if (!env.producedQtyApi.url) {
      await qualityInspectionRepository.noteExternalSyncSkipped(inspectionId, 'Produced Qty API (PRODUCED_QTY_API_URL) is not configured');
      return 'PENDING';
    }

    const claimed = await qualityInspectionRepository.claimExternalSync(inspectionId);
    if (!claimed) return 'SKIPPED'; // already SENT, being sent right now, or not released

    const inspection = await qualityInspectionRepository.findById(inspectionId);
    const lot = await qualityInspectionRepository.findMachinePlanningRow(inspection.machine_planning_id);
    const payload = buildPayload(inspection, lot);

    if (!payload.division) {
      const error = 'Line item has no Division - cannot build the API URL';
      await qualityInspectionRepository.completeExternalSync(inspectionId, { sent: false, error });
      logger.warn('Produced Qty API not called - missing division', { inspectionId, lotNo: payload.LotNo });
      return 'FAILED';
    }

    const url = new URL(`${env.producedQtyApi.url.replace(/\/+$/, '')}/${encodeURIComponent(payload.division)}`);
    const headers = { Accept: 'application/json' };
    if (env.producedQtyApi.token) headers.Authorization = `Bearer ${env.producedQtyApi.token}`;

    let response;
    try {
      response = await httpPost(url, payload, {
        headers,
        timeoutMs: env.producedQtyApi.timeoutMs,
        allowInsecureTls: env.producedQtyApi.allowInsecureTls,
      });
    } catch (err) {
      const error =
        err.code === 'HTTP_TIMEOUT'
          ? 'Produced Qty API timed out'
          : isCertError(err)
            ? 'Produced Qty API certificate was rejected (self-signed?) - set PRODUCED_QTY_API_ALLOW_INSECURE_TLS=true'
            : `Could not reach Produced Qty API (${err.code || err.message})`;
      // A timeout may still have been processed upstream - logged so it can be checked there.
      logger.error('Produced Qty API request failed', { inspectionId, url: url.toString(), code: err.code, error: err.message });
      await qualityInspectionRepository.completeExternalSync(inspectionId, { sent: false, error });
      return 'FAILED';
    }

    const { ok, message } = interpretResponse(response);
    const error = ok ? null : `Produced Qty API rejected the update (${response.status})${message ? `: ${message}` : ''}`;
    await qualityInspectionRepository.completeExternalSync(inspectionId, { sent: ok, error, response: response.body });

    if (ok) {
      logger.info('Produced Qty reported to external system', { inspectionId, lotNo: payload.LotNo, producedQty: payload.producedQty });
      await auditService.record({
        action: 'EXTERNAL_SYNC',
        module: 'quality_inspection',
        recordId: inspectionId,
        newValue: { url: url.toString(), payload, status: response.status, message },
        remarks: `Produced Qty sent to external system (${trigger})`,
      });
    } else {
      logger.error('Produced Qty API returned failure', { inspectionId, status: response.status, body: response.body.slice(0, 300) });
    }
    return ok ? 'SENT' : 'FAILED';
  } catch (err) {
    logger.error('Unexpected error while reporting Produced Qty', { inspectionId, error: err.message, stack: err.stack });
    return 'FAILED';
  }
}

// --- background retry ------------------------------------------------------------------------

let retryTimer = null;
let running = false;

async function retryDueOnce() {
  if (running || !isEnabled() || !env.producedQtyApi.url) return;
  running = true;
  try {
    const ids = await qualityInspectionRepository.findExternalSyncDue(env.producedQtyApi.maxAutoAttempts);
    for (const id of ids) {
      await syncInspection(id, { trigger: 'auto-retry' });
    }
  } catch (err) {
    logger.error('Produced Qty retry pass failed', { error: err.message });
  } finally {
    running = false;
  }
}

function startRetryLoop() {
  if (!isEnabled()) {
    logger.info('PRODUCED_QTY_API_ENABLED is off - Produced Qty is not sent to the external system on Release to Inventory');
    return;
  }
  if (retryTimer) return;
  const tick = async () => {
    await retryDueOnce();
    retryTimer = setTimeout(tick, env.producedQtyApi.retryIntervalMs);
  };
  retryTimer = setTimeout(tick, 10000); // first pass shortly after startup picks up anything left PENDING
  if (!env.producedQtyApi.url) logger.info('PRODUCED_QTY_API_URL not configured - releases will queue their Produced Qty report as PENDING');
}

function stopRetryLoop() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

module.exports = { isEnabled, syncInspection, buildPayload, retryDueOnce, startRetryLoop, stopRetryLoop };
