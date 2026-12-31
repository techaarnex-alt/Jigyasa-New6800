const amountFields = new Set([
  "amount", "basicPrice", "bookingAmount", "amountReceived", "grossAmount",
  "investmentAmount", "paymentAmount", "saleAmount", "manualAmount", "dealingAmount",
  "salary", "charges", "expense", "rate", "companyRate", "interestRate",
  "bighaRate", "biswaRate",
  "percentage", "partnerPercent", "plcPercent", "tdsAmount", "tdsPercent",
  "basicValue", "plcAmount", "saleValue", "companyValue", "partnerCommission",
  "netMargin", "developmentCharges", "totalPrice", "discount", "override", "ratePerSqft", "perSqft",
]);

export const isAmountField = name => amountFields.has(name);
