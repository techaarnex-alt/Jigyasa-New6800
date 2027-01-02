import { FiMenu } from "react-icons/fi";
import { NavigationIcon } from "./Icons.jsx";
import { useLayoutEffect, useRef } from "react";
import { StaffLogo } from "./StaffLogo.jsx";
import { navigationItems, isAccount, isAdmin, isPartner } from "./navigation.js";
import { initials, roleLabel } from "./session.js";
import { state } from "./state.js";
import { viewingPartner } from "./partnerView.js";
import { LinkedData } from "./LinkedData.jsx";

function ModuleButton({ module }) {
  const active = state.active === module.id ||
    (module.id === "dashboard" && state.active === "sales-commission-overview");
  const waiting = module.id === "registration" && isAdmin() ? state.bookingRequests.length : 0;
  return (
    <button
      className={
        active ? "module-btn active" : "module-btn"
      }
      data-action="switch"
      data-module={module.id}
      aria-current={active ? "page" : undefined}
    >
      <NavigationIcon section={module.id} />
      <span className="nav-label">{module.navLabel || module.label}</span>
      {waiting > 0 && <span className="nav-count" aria-label={waiting + " booking requests waiting"}>{waiting}</span>}
    </button>
  );
}

function SidebarGroup({ group, parent = "" }) {
  const active =
    group.moduleIds.includes(state.active) ||
    group.subgroups.some((subgroup) =>
      subgroup.moduleIds.includes(state.active),
    );
  const className =
    "module-menu" +
    (parent ? " module-menu-nested" : "") +
    (active ? " active" : "");

  return (
    <details className={className} name={parent ? "staff-submenu-" + parent : "staff-menu"} open={active}>
      <summary
        {...(group.opensFirst && state.active !== group.modules[0]?.id
          ? { "data-action": "switch", "data-module": group.modules[0]?.id }
          : {})}
        className={
          active
            ? "module-btn module-menu-trigger active"
            : "module-btn module-menu-trigger"
        }
      >
        <NavigationIcon section={group.label} />
        <span className="nav-label">{group.label}</span>
      </summary>
      <div className="module-menu-list">
        {group.modules.map((module) => (
          <button
            className={
              state.active === module.id
                ? "module-menu-item active"
                : "module-menu-item"
            }
            data-action="switch"
            data-module={module.id}
            aria-current={state.active === module.id ? "page" : undefined}
            key={module.id}
          >
            <span className="nav-label">{module.navLabel || module.label}</span>
          </button>
        ))}
        {group.subgroups.map((subgroup) => (
          <SidebarGroup group={subgroup} parent={group.label} key={subgroup.label} />
        ))}
      </div>
    </details>
  );
}

function StaffSidebar() {
  const items = navigationItems();
  const navigation = useRef(null);
  const activeModule = state.active;

  useLayoutEffect(() => {
    const menu = navigation.current;
    const current = menu?.querySelector('[aria-current="page"]');
    if (!current) return;
    const viewport = menu.getBoundingClientRect();
    const selected = current.getBoundingClientRect();
    // Scroll only the sidebar so the current section stays visible after remounts.
    if (selected.bottom > viewport.bottom - 12) menu.scrollTop += selected.bottom - viewport.bottom + 12;
    else if (selected.top < viewport.top + 12) menu.scrollTop += selected.top - viewport.top - 12;
  }, [activeModule]);

  return (
    <aside id="staff-sidebar" className="sidebar" aria-label="Main navigation">
      <a
        href="/"
        className="brand sidebar-brand"
        aria-label="Return to public website"
      >
        <span className="logo-tile">
          <StaffLogo />
        </span>
        <span>
          <span className="brand-name">Jgyasa Enterprises</span>
        </span>
      </a>
      <nav ref={navigation} className="modulebar" aria-label="Software modules">
        <div className="modulebar-inner">
          <ModuleButton module={{ id: "dashboard", label: "Dashboard" }} />
          {items.map((item) =>
            item.type === "module" ? (
              <ModuleButton module={item.module} key={item.module.id} />
            ) : (
              <SidebarGroup group={item} key={item.label} />
            ),
          )}
          {!viewingPartner() && (
            <ModuleButton
              module={{ id: "change-password", label: "Change Password" }}
            />
          )}
          {isAdmin() && (
            <ModuleButton module={{ id: "backup-restore", label: "Backup & Restore" }} />
          )}
          <button
            className="module-btn logout"
            data-action={viewingPartner() ? "close-partner-account" : "logout"}
          >
            <NavigationIcon section="logout" />
            <span className="nav-label">
              {viewingPartner() ? "Back to admin" : "Logout"}
            </span>
          </button>
        </div>
      </nav>
      <div className="sidebar-foot">
        Baraulikhalilabad, Lucknow
      </div>
    </aside>
  );
}

function StaffHeader() {
  const portal = isAccount()
    ? "Jigyasa Accounts Portal"
    : isPartner()
      ? "Aarnex InfraTech Portal"
      : "Jgyasa Enterprises Staff Software";

  return (
    <header className="appbar">
      <div className="appbar-inner">
        <div className="appbar-title">
          <label
            htmlFor="navToggle"
            className="nav-toggle"
            aria-label="Open navigation menu"
          >
            <FiMenu aria-hidden="true" />
          </label>
          <div>
            <div className="appbar-portal">{portal}</div>
            <div className="appbar-meta">
              Baraulikhalilabad, Lucknow
            </div>
          </div>
        </div>
        <div className="user-box">
          <div>
            <div className="user-name">
              {state.user?.name || "Staff member"}
            </div>
            <div className="user-role">
              <span>{roleLabel(state.user?.role) || "Staff"}</span>
              <button
                className="profile-logout"
                data-action={viewingPartner() ? "close-partner-account" : "logout"}
              >
                {viewingPartner() ? "Back to admin" : "Logout"}
              </button>
            </div>
          </div>
          <div className="avatar">{initials(state.user?.name)}</div>
        </div>
      </div>
    </header>
  );
}

export function StaffLayout({ children }) {
  return (
    <div className="shell app-shell">
      <input
        type="checkbox"
        id="navToggle"
        className="nav-toggle-input"
        aria-label="Show navigation menu"
        aria-controls="staff-sidebar"
      />
      <StaffSidebar />
      <label htmlFor="navToggle" className="nav-scrim" aria-hidden="true" />
      <div className="app-main">
        <StaffHeader />
        <main className="main">
          {viewingPartner() && (
            <aside className="partner-view-bar" aria-label="Partner account view">
              <span>
                <strong>You are viewing {state.user?.name}'s account.</strong>{" "}
                This is what the partner sees. View only.
              </span>
              <button
                type="button"
                className="btn btn-outline btn-small"
                data-action="admin-partner-commission"
              >
                View commission details
              </button>
              <button
                type="button"
                className="btn btn-gold btn-small"
                data-action="close-partner-account"
              >
                Back to admin
              </button>
            </aside>
          )}
          {children}
          <LinkedData />
        </main>
      </div>
    </div>
  );
}



