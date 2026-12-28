import {
  FiAward,
  FiBarChart2,
  FiBell,
  FiBook,
  FiBriefcase,
  FiCalendar,
  FiCreditCard,
  FiDollarSign,
  FiEye,
  FiEyeOff,
  FiFile,
  FiFileText,
  FiFolder,
  FiGrid,
  FiHelpCircle,
  FiImage,
  FiKey,
  FiLogOut,
  FiMap,
  FiMapPin,
  FiPhoneCall,
  FiShield,
  FiSquare,
  FiTag,
  FiTarget,
  FiTrendingUp,
  FiUser,
  FiUserPlus,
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
  "sales-commission-projects": "map",
  "sales-commission-leads": "newPerson",
  "sales-commission-followups": "call",
  "sales-commission-visits": "place",
  "sales-commission-customers": "people",
  "sales-commission-bookings": "building",
  "sales-commission-sales": "growth",
  "sales-commission-emi": "calendar",
  "sales-commission-earnings": "award",
  "sales-commission-team": "handshake",
  "sales-commission-wallet": "wallet",
  "sales-commission-targets": "target",
  "sales-commission-resources": "image",
  "sales-commission-documents": "folder",
  "sales-commission-notifications": "bell",
  "sales-commission-support": "help",
  "sales-commission-profile": "person",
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
  newPerson: FiUserPlus,
  call: FiPhoneCall,
  place: FiMapPin,
  growth: FiTrendingUp,
  award: FiAward,
  target: FiTarget,
  image: FiImage,
  folder: FiFolder,
  bell: FiBell,
  help: FiHelpCircle,
  person: FiUser,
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
