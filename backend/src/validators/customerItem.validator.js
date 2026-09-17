const { z } = require('zod');

const replaceMappedItemsSchema = z.object({
  itemIds: z.array(z.coerce.number().int().positive()),
});

module.exports = { replaceMappedItemsSchema };
