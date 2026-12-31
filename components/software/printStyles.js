import stylesheet from "../../style.css?raw";

function documentStyles(type) {
  const marker = "/* Staff print: " + type + " */";
  const opening = stylesheet.indexOf("{", stylesheet.indexOf(marker));
  const ending = stylesheet.indexOf("/* End staff print */", opening);
  return stylesheet
    .slice(opening + 1, ending)
    .trimEnd()
    .slice(0, -1);
}

const amountStyles = documentStyles("amount");

export const eReceiptStyles = documentStyles("e-receipt");
export const statementStyles = documentStyles("statement");
export const receiptStyles = documentStyles("receipt") + amountStyles;
export const recordStyles = documentStyles("record") + amountStyles;
export const allotmentStyles = documentStyles("allotment") + amountStyles;
export const incomeReportStyles = documentStyles("income-report") + amountStyles;
export const salesReportStyles = documentStyles("sales-report") + amountStyles;
