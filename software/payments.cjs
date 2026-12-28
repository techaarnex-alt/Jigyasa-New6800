const { findPlot, newId, paise, parse, text, validDate } = require("./cancellation.cjs");
const { createPaymentService } = require("../features/erp-core/payments.js");
module.exports = createPaymentService({ findPlot, newId, paise, parse, text, validDate });
