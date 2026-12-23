import {
  FiBarChart2,
  FiBook,
  FiBriefcase,
  FiCalendar,
  FiCreditCard,
  FiDollarSign,
  FiEye,
  FiEyeOff,
  FiFile,
  FiFileText,
  FiGrid,
  FiKey,
  FiLogOut,
  FiMap,
  FiShield,
  FiSquare,
  FiTag,
  FiUsers,
} from "react-icons/fi";
import { LuBuilding2, LuHandshake, LuLeaf } from "react-icons/lu";

const navIconFor = {
  dashboard: "dashboard",
  Sales: "people",
  Buyers: "people",
  "franchise-buyers": "people",
  "Plot Management": "building",
  "project-status": "building",
  "plot-management": "map",
  registry: "file",
  "Land Management": "leaf",
  "land-management": "leaf",
  kisan: "leaf",
  Account: "wallet",
  accounts: "wallet",
  daybook: "book",
  expenses: "wallet",
  notes: "note",
  "franchise-partners": "handshake",
  "franchise-partner-accounts": "handshake",
  "franchise-partner-transactions": "handshake",
  "HR Management": "briefcase",
  hr: "briefcase",
  attendance: "calendar",
  Reports: "chart",
  report: "chart",
  "pending-balance-report": "chart",
  "franchise-sale-report": "chart",
  registration: "file",
  "Investor Management": "investor",
  investor: "investor",
  admin: "shield",
  promoter: "people",
  "franchise-booking": "file",
  "franchise-pendency": "note",
  "franchise-dues": "calendar",
  "franchise-plot-hold": "tag",
  Drivers: "people",
  Leads: "people",
  "vehicle-ledger": "book",
  "task-management": "note",
  "Partner Management": "wallet",
  "attendance-request": "calendar",
  "investor-fund-ledger": "wallet",
  "project-report": "chart",
  "change-password": "key",
  logout: "logout",
};

const icons = {
  dashboard: FiGrid,
  people: FiUsers,
  building: LuBuilding2,
  map: FiMap,
  leaf: LuLeaf,
  wallet: FiCreditCard,
  handshake: LuHandshake,
  briefcase: FiBriefcase,
  chart: FiBarChart2,
  file: FiFileText,
  book: FiBook,
  investor: FiDollarSign,
  shield: FiShield,
  key: FiKey,
  logout: FiLogOut,
  calendar: FiCalendar,
  note: FiFile,
  tag: FiTag,
};

export function NavigationIcon({ section }) {
  const Icon = icons[navIconFor[section]] ?? FiSquare;
  return <Icon className="nav-ico" aria-hidden="true" />;
}

export function PasswordToggle() {
  return (
    <button
      className="password-toggle"
      type="button"
      data-action="toggle-password"
      aria-label="Show password"
      aria-pressed="false"
    >
      <FiEye aria-hidden="true" />
      <FiEyeOff aria-hidden="true" />
    </button>
  );
}
