/**
 * Dummy Coil Info API, for testing the "Get Coil Info" button on the operator app's Coil Info
 * dialog without reaching the real plant IOT API (192.168.1.205, internal network only). Mirrors
 * that API's real contract exactly (see coilLookup.service.js):
 *
 *   GET {COIL_LOOKUP_API_URL}/{Div}/{CoilNo}
 *   -> { message: "Success", StatusFlag: "Y", TotalRecords: 0,
 *        Details: { Grade, Weight, CoilSize } }
 *   -> { message: "No Record Found", StatusFlag: "N", TotalRecords: 0 }   (unknown coil)
 *
 * Usage:
 *   node scripts/dummyCoilInfoApi.js [port]
 *   Then set COIL_LOOKUP_API_URL=http://localhost:<port> in backend/.env and restart the backend.
 */
const http = require('http');

const PORT = process.argv[2] || 4998;

// Keyed by coil number (case-insensitive) - Div is accepted and logged but not used to vary the
// response, since the real API keys primarily on CoilNo and Div is just part of its URL shape.
// Add/replace entries here to try different values from the operator app.
const DUMMY_COILS = {
  '22A5NG4000': { Grade: 'Off White', Weight: 840.0, CoilSize: '0.47 x 1220 x 2500' },
  'COIL-100025': { Grade: 'SS304', Weight: 2450.5, CoilSize: '1250 x 2.0 mm' },
};

const server = http.createServer((req, res) => {
  const parts = req.url.split('?')[0].split('/').filter(Boolean);
  const [div, coilNo] = parts;
  console.log(`[dummy-coil-api] ${req.method} ${req.url} -> div=${div} coilNo=${coilNo}`);

  res.setHeader('Content-Type', 'application/json');

  const match = coilNo && DUMMY_COILS[coilNo.toUpperCase()];
  if (!div || !coilNo || !match) {
    res.end(JSON.stringify({ message: 'No Record Found', StatusFlag: 'N', TotalRecords: 0 }));
    return;
  }

  res.end(JSON.stringify({ message: 'Success', StatusFlag: 'Y', TotalRecords: 0, Details: match }));
});

server.listen(PORT, () => {
  console.log(`Dummy Coil Info API listening on http://localhost:${PORT}`);
  console.log(`Set COIL_LOOKUP_API_URL=http://localhost:${PORT} in backend/.env, then restart the backend.`);
  console.log(`Known coil numbers: ${Object.keys(DUMMY_COILS).join(', ')} (any other coil number returns "not found")`);
});
