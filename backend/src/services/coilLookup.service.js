const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

/**
 * Looks up coil details (grade, size, weight) from the plant's IOT API for a given division +
 * coil number. Returns null fields for whatever the API doesn't provide - the operator fills the
 * rest in manually. Throws ApiError if the feature isn't configured, or the call fails/times out.
 *
 * Real contract (confirmed, not guessed - see COIL_LOOKUP_API_URL in .env):
 *   GET {COIL_LOOKUP_API_URL}/{Div}/{CoilNo}
 *   -> { message: "Success", StatusFlag: "Y", TotalRecords: 0,
 *        Details: { Grade, Weight, CoilSize } }
 * A failed/empty lookup comes back as StatusFlag "N" (or no Details object) rather than an HTTP
 * error status - TotalRecords is not a reliable signal either way (the API returns 0 there even
 * on a genuine hit), so StatusFlag + Details presence is what this treats as ground truth.
 */
async function lookupCoil(coilNo, div) {
  if (!env.coilLookup.url) {
    throw ApiError.badRequest('Coil lookup API is not configured. Enter coil details manually.');
  }
  if (!div) {
    throw ApiError.badRequest('Division is required to look up coil info. Enter coil details manually.');
  }

  const url = `${env.coilLookup.url.replace(/\/$/, '')}/${encodeURIComponent(div)}/${encodeURIComponent(coilNo)}`;
console.log(url)
  const headers = { Accept: 'application/json' };
  if (env.coilLookup.apiKey) {
    headers['X-API-Key'] = env.coilLookup.apiKey;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.coilLookup.timeoutMs);

  let response;
  try {
    response = await fetch(url, { method: 'GET', headers, signal: controller.signal });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw ApiError.internal('Coil lookup API timed out. Enter coil details manually.');
    }
    logger.error('Coil lookup API request failed', { error: err.message });
    throw ApiError.internal('Could not reach the coil lookup API. Enter coil details manually.');
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 404) {
    throw ApiError.notFound(`No coil info found for "${coilNo}".`);
  }
  if (!response.ok) {
    logger.error('Coil lookup API returned an error status', { status: response.status });
    throw ApiError.internal(`Coil lookup API returned an error (${response.status}). Enter coil details manually.`);
  }

  const raw = await response.json();
  if (raw?.StatusFlag === 'N' || !raw?.Details) {
    throw ApiError.notFound(raw?.message && raw.message !== 'Success' ? raw.message : `No coil info found for "${coilNo}".`);
  }

  const { Grade, Weight, CoilSize } = raw.Details;
  const coilWt = Weight != null ? Number(Weight) : null;

  return {
    coilNo,
    grade: Grade ? String(Grade) : null,
    coilSize: CoilSize ? String(CoilSize) : null,
    coilWt: coilWt != null && !Number.isNaN(coilWt) ? coilWt : null,
  };
}

module.exports = { lookupCoil };
