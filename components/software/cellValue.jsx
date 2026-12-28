// One way to show saved values on screen, so every section looks the same.
// Saved data, searches, sorting and exports keep the original values.

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const gap = "\u00a0"; // keeps "28 Dec 2026" on one line

// Times saved with a zone are shown in Indian time; plain dates are left as entered.
function local(value) {
  const text = String(value ?? "").trim();
  if (!/T.*(Z|[+-]\d\d:?\d\d)$/.test(text)) return text;
  const time = Date.parse(text);
  return Number.isFinite(time)
    ? new Date(time + 330 * 60000).toISOString().slice(0, 16)
    : text;
}

export function showDate(value) {
  const text = local(value);
  const match = /^(\d{4})-(\d\d)-(\d\d)/.exec(text);
  return match && months[match[2] - 1]
    ? [match[3], months[match[2] - 1], match[1]].join(gap)
    : text;
}

export function showDateTime(value) {
  const text = local(value);
  const time = /[T ](\d\d):(\d\d)/.exec(text);
  if (!time) return showDate(text);
  const hour = Number(time[1]);
  return `${showDate(text)}, ${hour % 12 || 12}:${time[2]}${gap}${hour < 12 ? "am" : "pm"}`;
}

export function showMonth(value) {
  const match = /^(\d{4})-(\d\d)$/.exec(String(value ?? ""));
  return match && months[match[2] - 1] ? months[match[2] - 1] + gap + match[1] : String(value ?? "");
}

const longId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{22}$/i;

export function ShortId({ id }) {
  return (
    <span className="cell-id" title={id}>
      {longId.test(id) ? id.slice(0, 8).toUpperCase() : id}
    </span>
  );
}

// Dates, partner names with their ID, and long record numbers in table cells.
export function cellValue(value) {
  if (typeof value !== "string") return value;
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return showDate(value);
  if (longId.test(value)) return <ShortId id={value} />;
  const partner = /^(.+) \(([A-Z]{2}-\d+)\)$/.exec(value);
  if (partner)
    return (
      <span className="cell-person">
        <strong>{partner[1]}</strong>
        <small>{partner[2]}</small>
      </span>
    );
  return /^[A-Z]{2,3}-?\d+$/i.test(value) ? <ShortId id={value} /> : value;
}
