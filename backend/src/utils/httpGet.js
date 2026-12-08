const http = require('http');
const https = require('https');

/**
 * Plain HTTP request for the plant's third-party APIs (coil lookup, production plan, produced-qty
 * push), using Node's http/https modules instead of global fetch so certificate verification can
 * be relaxed per call. Those APIs sit on internal IPs with self-signed HTTPS certificates - Postman
 * skips that check by default, Node does not. `allowInsecureTls` applies to this one request only,
 * never process-wide.
 *
 * Resolves { status, body } for any HTTP status. Rejects with err.code === 'HTTP_TIMEOUT' on
 * timeout, or the underlying socket/TLS error (ECONNREFUSED, SELF_SIGNED_CERT_IN_CHAIN, ...).
 */
function httpRequest(method, url, { headers = {}, body = null, timeoutMs = 15000, allowInsecureTls = false } = {}) {
  return new Promise((resolve, reject) => {
    const target = url instanceof URL ? url : new URL(url);
    const isHttps = target.protocol === 'https:';
    const payload = body == null ? null : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8');
    const options = { method, headers: { ...headers } };
    if (payload) {
      if (!options.headers['Content-Type']) options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = payload.length;
    }
    if (isHttps && allowInsecureTls) {
      options.rejectUnauthorized = false;
    }
    const req = (isHttps ? https : http).request(target, options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    req.setTimeout(timeoutMs, () => {
      const err = new Error('Request timed out');
      err.code = 'HTTP_TIMEOUT';
      req.destroy(err);
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function httpGet(url, options) {
  return httpRequest('GET', url, options);
}

/** POST with a JSON body (objects are JSON.stringify'd). */
function httpPost(url, body, options = {}) {
  return httpRequest('POST', url, { ...options, body });
}

/** True when a request error is a TLS certificate rejection (self-signed, expired, unknown CA). */
function isCertError(err) {
  return /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(err?.code || '');
}

module.exports = { httpRequest, httpGet, httpPost, isCertError };
