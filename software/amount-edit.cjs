const { randomBytes } = require("node:crypto");
const { checkEditPassword } = require("./edit-password.cjs");
const { createAmountEditService } = require("../features/erp-core/amount-edit.js");
module.exports = createAmountEditService({ randomBytes, checkEditPassword });
