const { z } = require('zod');

// machines.device_id is VARCHAR(50) and machines.slave_id is INT UNSIGNED, so the incoming
// values are coerced to match those columns rather than compared loosely - devices send
// ID/SL_ID/value as JSON strings (per the current gateway payload, e.g.
// {"Type":"gangahr3","ID":"3","DATE":"07-10-26","TIME":"17:37:12","SL_ID":"1","RegAd":"0",
// "Length":"1","value":"31"}) but this tolerates them arriving as JSON numbers too. ID is the
// device identifier (matched against machines.device_id, e.g. "3" -> CTL-1) - Type is a separate,
// unrelated gateway/product label and is never used for machine lookup. RegAd ("register
// address") and Length are PLC/Modbus framing details this app has no use for - zod drops unknown
// keys by default, so they're simply not listed here rather than explicitly ignored.
const mqttProductionMessageSchema = z.object({
  ID: z.coerce.string().min(1),
  SL_ID: z.coerce.number().int().nonnegative(),
  DATE: z.string().min(1),
  TIME: z.string().min(1),
  value: z.coerce.number().nonnegative(),
});

module.exports = { mqttProductionMessageSchema };
