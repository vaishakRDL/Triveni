/**
 * Dummy external "Schedule Details API", for testing the "Fetch from API" option on the Upload
 * Production Order screen without a real external system. Mirrors the real contract: GET
 * {url}?date=YYYY-MM-DD, static bearer token, response { success, message, Details: [...] }.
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
// unknown code in an uploaded Excel file would. Fields match the real API's Details[] exactly -
// no operator/lotNo/doDate, since the real response doesn't return those either.
const DUMMY_ROWS = [
  { UniqueID: 21061, LineId: 1, orderNo: 1988, machine: 'CTL-1', priority: 'P1', customer: 'ADITYA (JW)', item: 'CHQ', size: '1.2X1250XC', quantity: '25', coilNo: 'T351891001', division: 'SSD' },
  { UniqueID: 21062, LineId: 2, orderNo: 1988, machine: 'CTL-3', priority: 'P2', customer: 'ADITYA (JW)', item: 'CHQ', size: '1.5X1250XC', quantity: '40', coilNo: 'T351891002', division: 'SSD' },
  { UniqueID: 21063, LineId: 3, orderNo: 1989, machine: 'HR-2', priority: 'P1', customer: 'KOTHARI (JW)', item: 'CHQ', size: '1.2X1250XC', quantity: '5', coilNo: 'T351891003', division: 'SSD' },
  { UniqueID: 21064, LineId: 4, orderNo: 1989, machine: 'SLITTING-2', priority: 'P2', customer: 'ADITYA (JW)', item: 'CHQ', size: '1.5X1250XC', quantity: '32', coilNo: 'T351891004', division: 'SSD' },
];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const date = url.searchParams.get('date');
  const auth = req.headers.authorization || '';
  console.log(`[dummy-plan-api] ${req.method} ${req.url} date=${date} auth=${auth || '(none)'}`);

  res.setHeader('Content-Type', 'application/json');

  if (EXPECTED_TOKEN && auth !== `Bearer ${EXPECTED_TOKEN}`) {
    res.statusCode = 401;
    res.end(JSON.stringify({ success: false, message: 'Unauthorized' }));
    return;
  }

  res.end(JSON.stringify({ success: true, message: 'Production order created successfully', Details: DUMMY_ROWS }));
});

server.listen(PORT, () => {
  console.log(`Dummy Production Plan API listening on http://localhost:${PORT}`);
  console.log(`Set PRODUCTION_PLAN_API_URL=http://localhost:${PORT}/plan in backend/.env, then restart the backend.`);
  if (EXPECTED_TOKEN) console.log(`Also set PRODUCTION_PLAN_API_TOKEN=${EXPECTED_TOKEN}`);
});
