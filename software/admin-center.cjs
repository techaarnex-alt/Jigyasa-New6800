const { randomBytes } = require("node:crypto");
const { prepareRegistrationPlot } = require("./registration.cjs");
const { checkEditPassword, unlockMs } = require("./edit-password.cjs");
const { createAdminCenterService } = require("../features/erp-core/admin-center.js");
module.exports = createAdminCenterService({ randomBytes, prepareRegistrationPlot, checkEditPassword, unlockMs });
