const smallNumbers = [
  "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
  "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
  "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const scales = [
  [10_000_000, "Crore"],
  [100_000, "Lakh"],
  [1_000, "Thousand"],
  [100, "Hundred"],
];

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  trailingZeroDisplay: "stripIfInteger",
});

export function formatPrintMoney(amount) {
  return Number.isFinite(amount) ? inr.format(amount) : "—";
}

function numberWords(number) {
  if (number < 20) return smallNumbers[number];
  if (number < 100) {
    const units = number % 10;
    return tens[Math.floor(number / 10)] + (units ? `-${smallNumbers[units]}` : "");
  }
  const [scale, name] = scales.find(([size]) => number >= size);
  const remainder = number % scale;
  return `${numberWords(Math.floor(number / scale))} ${name}${remainder ? ` ${numberWords(remainder)}` : ""}`;
}

export function currencyInWords(formattedAmount) {
  if (typeof formattedAmount !== "string") return "";
  const parts = formattedAmount.match(/^(-?)₹(\d+(?:,\d+)*)(?:\.(\d{1,2}))?$/);
  if (!parts) return "";
  const [, sign, whole, fraction = ""] = parts;
  const rupees = Number(whole.replaceAll(",", ""));
  const paise = Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(rupees)) return "";

  const words = [];
  if (rupees || !paise) words.push(`${numberWords(rupees)} ${rupees === 1 ? "Rupee" : "Rupees"}`);
  if (paise) words.push(`${numberWords(paise)} ${paise === 1 ? "Paisa" : "Paise"}`);
  return `${sign && (rupees || paise) ? "Minus " : ""}${words.join(" and ")} Only`;
}

export function printMoneyHtml(amount) {
  const formatted = formatPrintMoney(amount);
  const words = currencyInWords(formatted);
  return words ? `${formatted}<small class="amount-in-words">${words}</small>` : formatted;
}
