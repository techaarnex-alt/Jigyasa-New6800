import { currencyInWords, formatPrintMoney } from "./printMoney.js";

export function MoneyWords({ formatted, printOnly = false }) {
  const words = currencyInWords(formatted);
  return words ? <small className={printOnly ? "amount-in-words print-only" : "amount-in-words"}>{words}</small> : null;
}

export function PrintMoney({ amount, screenValue }) {
  const formatted = formatPrintMoney(amount);
  const printValue = <>{formatted}<MoneyWords formatted={formatted} /></>;
  return screenValue === undefined ? printValue : (
    <>
      <span className="screen-money">{screenValue}</span>
      <span className="print-only">{printValue}</span>
    </>
  );
}
