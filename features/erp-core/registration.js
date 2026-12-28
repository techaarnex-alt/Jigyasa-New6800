const bookingPrefix = "REGISTRATION_FORM:";
const plotPrefix = "PLOT_MANAGEMENT:";

function savedDetails(notes, prefix) {
  if (!notes?.startsWith(prefix)) return {};
  try {
    return JSON.parse(notes.slice(prefix.length)) || {};
  } catch {
    return {};
  }
}

function correctedPayment(saved, previous, next) {
  if (saved === "" || saved == null) return next || "";
  if (previous === "" || previous == null) return next || saved;
  const paise = value => Math.round(Number(String(value ?? "").replaceAll(",", "")) * 100);
  const received = paise(saved);
  const oldAdvance = paise(previous);
  const newAdvance = paise(next);
  if (previous === next || (Number.isFinite(oldAdvance) && oldAdvance === newAdvance)) return saved;
  if (![received, oldAdvance, newAdvance].every(Number.isSafeInteger)) return next || saved;
  return String((Math.max(received - oldAdvance, 0) + newAdvance) / 100);
}

function prepareRegistrationPlot(record, existing, plot, plots, agentId) {
  const booking = savedDetails(record.notes, bookingPrefix);
  const previous = savedDetails(existing?.notes, bookingPrefix);
  const plotData = {
    entity: "plot",
    project: plot.contact,
    block: plot.reference,
    number: plot.title,
    rate: plot.amount,
    ...savedDetails(plot.notes, plotPrefix),
  };
  const samePlot = (item) =>
    item.project === booking.project &&
    (item.block || "") === (booking.block || "") &&
    String(item.plotNumber || item.number) === booking.plotNumber;
  if (
    !booking.project ||
    !booking.plotNumber ||
    plotData.entity !== "plot" ||
    !samePlot(plotData)
  ) {
    return { error: "Choose a plot from the selected project." };
  }
  if (previous.plotNumber && !samePlot(previous)) {
    return {
      error: "An existing booking must stay linked to its original plot.",
      status: 409,
    };
  }
  const status = String(plotData.status || plot.status || "Available");
  if (
    (plotData.registrationId && plotData.registrationId !== record.id) ||
    plots.some(
      (item) =>
        item.id !== plot.id &&
        savedDetails(item.notes, plotPrefix).registrationId === record.id,
    )
  ) {
    return {
      error: "This booking or plot is already linked to another record.",
      status: 409,
    };
  }
  const editingThisPlot =
    plotData.registrationId === record.id ||
    Boolean(previous.plotNumber && samePlot(previous));
  if (
    /hold|cancel|free/i.test(status) ||
    (!editingThisPlot && /book|sold|register/i.test(status))
  ) {
    return {
      error: `Plot ${booking.plotNumber} is ${status.toLowerCase()} and cannot be booked.`,
      status: 409,
    };
  }
  const commissionSource =
    !existing || agentId || previous.commissionSource === "sales"
      ? "sales"
      : previous.commissionSource;
  const invalid = booking.totalPrice ? priceError(booking) : "";
  if (invalid) return { error: invalid };
  const notes =
    bookingPrefix +
    JSON.stringify({
      ...booking,
      ...(booking.totalPrice ? priceFields(booking) : {}),
      commissionSource,
      siteAddress: previous.siteAddress,
      partner: previous.partner,
      partnerName: previous.partnerName,
      partnerCommission: previous.partnerCommission,
    });
  const plotStatus =
    editingThisPlot && /book|sold|register/i.test(status) ? status : "Booked";
  const plotNotes =
    plotPrefix +
    JSON.stringify({
      ...plotData,
      commissionSource: commissionSource || plotData.commissionSource,
      status: plotStatus,
      registrationId: record.id,
      buyerName: booking.name,
      buyerMobile: booking.mobile,
      bookingAmount: existing
        ? correctedPayment(plotData.bookingAmount, previous.bookingAmount, booking.bookingAmount)
        : booking.bookingAmount || plotData.bookingAmount || "",
      ...(existing && plotData.amountReceived != null && plotData.amountReceived !== "" ? {
        amountReceived: correctedPayment(plotData.amountReceived, previous.bookingAmount, booking.bookingAmount),
      } : {}),
      bookingDate: booking.bookingDate || plotData.bookingDate || "",
      paymentStatus: plotData.paymentStatus || "Booking received",
    });
  if (notes.length > 4000 || plotNotes.length > 4000)
    return { error: "The booking or plot details are too long to save." };
  return { notes, plotNotes, plotStatus };
}

function routeRegistrationCommission(records, bookingId, plotId) {
  const booking = records.find(
    (item) => item.id === bookingId && item.module === "registration",
  );
  const plot = records.find(
    (item) => item.id === plotId && item.module === "plot-management",
  );
  const updates = [
    [booking, bookingPrefix],
    [plot, plotPrefix],
  ].flatMap(([record, prefix]) => {
    if (!record?.notes?.startsWith(prefix)) return [];
    const details = savedDetails(record.notes, prefix);
    if (details.commissionSource === "sales") return [];
    const notes =
      prefix + JSON.stringify({ ...details, commissionSource: "sales" });
    return [{ record, notes }];
  });
  if (updates.some(({ notes }) => notes.length > 4000)) return false;
  for (const { record, notes } of updates) record.notes = notes;
  return true;
}

import { priceError, priceFields } from "./booking-price.js";
export default { prepareRegistrationPlot, routeRegistrationCommission };
