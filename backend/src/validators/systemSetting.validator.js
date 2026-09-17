const { z } = require('zod');

const setDataSourceSchema = z.object({
  source: z.enum(['MQTT', 'JSON']),
});

module.exports = { setDataSourceSchema };
