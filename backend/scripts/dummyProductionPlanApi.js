/**
 * Dummy external "Schedule Details API", for testing the "Fetch from API" option on the Upload
 * Production Order screen without a real external system. Mirrors the real contract: GET
 * {url}/YYYY-MM-DD, static bearer token, response { success, message, Details: [...] }.
 * Run it, point PRODUCTION_PLAN_API_URL at it, restart the backend, then use "Fetch from API".
 *
 * Usage:
 *   node scripts/dummyProductionPlanApi.js [port] [expectedToken]
 *   If expectedToken is given, requests missing/mismatching "Authorization: Bearer <token>" get
 *   a 401 - omit it to accept any request, matching PRODUCTION_PLAN_API_TOKEN left unset.
 */
const http = require('http');
const { URL } = require('url');

const PORT = process.argv[2] || 4999;
const EXPECTED_TOKEN = process.argv[3] || null;

// Replace machine/customer/item with real values from YOUR masters (Machine/Customer/Item) if
// these don't exist in your DB - unknown codes fail validation on the Upload screen, same as an
// unknown code in an uploaded Excel file would. Fields match the real API's Details[] exactly (dimensions as separate Thick / Width / Length) -
// no operator/doDate, since the real response doesn't return those either.
const DUMMY_ROWS = [
  {
    "UniqueID": 32382,
    "LineId": 1,
    "orderNo": 50122,
    "machine": "CTL-2 (Rottary)",
    "priority": "M",
    "customer": "SRI RAMAJAYAM",
    "item": "CRSH_IS 513CR2_K_1.0",
    "quantity": "14680",
    "coilNo": "C65514",
    "division": "TRD",
    "Thick": 1.00,
    "Width": 1250,
    "Length": 2500,
    "LotNo": "T26-Nov-3732"
  },
  {
    "UniqueID": 32382,
    "LineId": 1,
    "orderNo": 50123,
    "machine": "CTL-2 (Rottary)",
    "priority": "M",
    "customer": "SRI RAMAJAYAM",
    "item": "CRSH_IS 513CR2_K_1.0",
    "quantity": "14680",
    "coilNo": "C65514",
    "division": "TRD",
    "Thick": 1.00,
    "Width": 1250,
    "Length": 2500,
    "LotNo": "T26-Nov-3732"
  },
  {
    "UniqueID": 32382,
    "LineId": 1,
    "orderNo": 50124,
    "machine": "CTL-2 (Rottary)",
    "priority": "M",
    "customer": "SRI RAMAJAYAM",
    "item": "CRSH_IS 513CR2_K_1.0",
    "quantity": "14680",
    "coilNo": "C65514",
    "division": "TRD",
    "Thick": 1.00,
    "Width": 1250,
    "Length": 2500,
    "LotNo": "T26-Nov-3732"
  },
  {
    "UniqueID": 32382,
    "LineId": 1,
    "orderNo": 50125,
    "machine": "CTL-2 (Rottary)",
    "priority": "M",
    "customer": "SRI RAMAJAYAM",
    "item": "CRSH_IS 513CR2_K_1.0",
    "quantity": "14680",
    "coilNo": "C65514",
    "division": "TRD",
    "Thick": 1.00,
    "Width": 1250,
    "Length": 2500,
    "LotNo": "T26-Nov-3732"
  }
];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  // Real API takes the date as the last path segment: GET /GetScheduleDetails/YYYY-MM-DD
  const date = url.pathname.split('/').filter(Boolean).pop() || url.searchParams.get('date');
  const auth = req.headers.authorization || '';
  console.log(`[dummy-plan-api] ${req.method} ${req.url} date=${date} auth=${auth || '(none)'}`);

  res.setHeader('Content-Type', 'application/json');

  if (EXPECTED_TOKEN && auth !== `Bearer ${EXPECTED_TOKEN}`) {
    res.statusCode = 401;
    res.end(JSON.stringify({ success: false, message: 'Unauthorized' }));
    return;
  }

  // Produced Qty push: POST /PostScheduleFromIoT/{Div} - point PRODUCED_QTY_API_URL at
  // http://localhost:<port>/PostScheduleFromIoT. Echoes the body; a "FAIL" division returns 500 so
  // the retry path can be tested.
  if (req.method === 'POST') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      console.log(`[dummy-plan-api] POST body div=${date}: ${raw}`);
      if (date === 'FAIL') {
        res.statusCode = 500;
        res.end(JSON.stringify({ success: false, message: 'Simulated failure' }));
        return;
      }
      res.end(JSON.stringify({ success: true, message: 'Produced quantity updated successfully' }));
    });
    return;
  }

  res.end(JSON.stringify({ success: true, message: 'Production order created successfully', Details: DUMMY_ROWS }));
});

server.listen(PORT, () => {
  console.log(`Dummy Production Plan API listening on http://localhost:${PORT}`);
  console.log(`Set PRODUCTION_PLAN_API_URL=http://localhost:${PORT}/plan in backend/.env, then restart the backend.`);
  if (EXPECTED_TOKEN) console.log(`Also set PRODUCTION_PLAN_API_TOKEN=${EXPECTED_TOKEN}`);
});
