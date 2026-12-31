// One place for the price of a booking: basic price + PLC + development charges.
// Bookings saved before this existed have no totalPrice and keep the total they were saved with.
const amount = value => {
  const number = Number(String(value ?? "").replaceAll(",", ""));
  return Number.isFinite(number) && number > 0 ? number : 0;
};
const rupees = value => Math.round(value * 100) / 100;

// Development charges filled in for a new booking, in rupees per sq ft of the plot.
export const developmentRate = 50;
export const plotDevelopment = area => rupees(amount(area) * developmentRate);

// Plot price at a rate per sq ft.
export const priceAtRate = (rate, area) => rupees(amount(rate) * amount(area));

// A partner's commission given per sq ft, and what it comes to as a percentage of basic price + PLC.
export function partnerShare({ perSqft, area, basic, plc }) {
  const total = priceAtRate(perSqft, area);
  const base = basic + plc;
  return { total, base, percent: base ? Math.round(total / base * 10000) / 100 : 0 };
}

export function bookingPrice({ basicPrice, plcPercent, developmentCharges }) {
  const basic = rupees(amount(basicPrice));
  const plc = rupees(basic * amount(plcPercent) / 100);
  const development = rupees(amount(developmentCharges));
  return { basic, plc, development, total: rupees(basic + plc + development) };
}

export const bookingTotal = (booking, savedTotal) => booking?.totalPrice || savedTotal;

// The fields kept on the booking.
export function priceFields(booking) {
  const price = bookingPrice(booking);
  return {
    plcPercent: String(amount(booking.plcPercent)),
    plcAmount: String(price.plc),
    developmentCharges: price.development ? String(price.development) : "",
    totalPrice: String(price.total),
  };
}

export function priceError({ plcPercent, developmentCharges }) {
  const valid = (value, max) => value === "" || value == null || (Number(value) >= 0 && Number(value) <= max);
  if (!valid(plcPercent, 100)) return "PLC must be between 0 and 100%.";
  if (!valid(developmentCharges, 9999999999)) return "Enter valid development charges, or leave them blank.";
  return "";
}
