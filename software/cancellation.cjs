const { randomBytes } = require("node:crypto");
const { createCancellationService } = require("../features/erp-core/cancellation.js");
module.exports = createCancellationService({ randomBytes });
