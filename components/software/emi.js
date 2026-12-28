// Interest-free EMI plan: (total price − booking amount) split over the chosen months.
export const emiTenures = [6, 12, 18, 24, 48, 60];

// Same day in a later month; 31 Jan + 1 month gives the last day of February.
function addMonths(iso, count) {
  const [year, month, day] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + count, Math.min(day, last))).toISOString().slice(0, 10);
}

export function emiSchedule({ totalPrice, basicPrice, bookingAmount, bookingDate, emiMonths }) {
  const months = Number(emiMonths);
  const balance = Math.round((Number(totalPrice || basicPrice) || 0) * 100) - Math.round((Number(bookingAmount) || 0) * 100);
  return emiTenures.includes(months) ? splitMonthly(balance, months, bookingDate) : null;
}

// Splits an amount in paise over the months; the first instalment is due one month after "start".
export function splitMonthly(balance, months, start) {
  if (!(months >= 1) || balance <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(start || "")) return null;
  // Whole paise; the last instalment takes the rounding difference so the total is exact.
  const each = Math.floor(balance / months);
  let remaining = balance;
  const rows = Array.from({ length: months }, (_, index) => {
    const amount = index === months - 1 ? remaining : each;
    remaining -= amount;
    return { number: index + 1, due: addMonths(start, index + 1), amount: amount / 100, balance: remaining / 100 };
  });
  return { months, total: balance / 100, monthly: each / 100, rows };
}

export const rupees = (value) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

export const monthName = (iso) =>
  new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
