import { FiMenu } from "react-icons/fi";
import { NavigationIcon } from "./Icons.jsx";
import { StaffLogo } from "./StaffLogo.jsx";
import { navigationItems, isAccount, isPartner } from "./navigation.js";
import { initials, roleLabel } from "./session.js";
import { state } from "./state.js";
import { LinkedData } from "./LinkedData.jsx";

function ModuleButton({ module }) {
  return (
    <button
      className={
        state.active === module.id ? "module-btn active" : "module-btn"
      }
      data-action="switch"
      data-module={module.id}
    >
      <NavigationIcon section={module.id} />
      <span className="nav-label">{module.navLabel || module.label}</span>
    </button>
  );
}

function SidebarGroup({ group, nested = false }) {
  const active =
    group.moduleIds.includes(state.active) ||
    group.subgroups.some((subgroup) =>
      subgroup.moduleIds.includes(state.active),
    );
  const className =
    "module-menu" +
    (nested ? " module-menu-nested" : "") +
    (active ? " active" : "");

  return (
    <details className={className} open={active}>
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
            key={module.id}
          >
            {module.navLabel || module.label}
          </button>
        ))}
        {group.subgroups.map((subgroup) => (
          <SidebarGroup group={subgroup} nested key={subgroup.label} />
        ))}
      </div>
    </details>
  );
}

function StaffSidebar() {
  const items = navigationItems();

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
          <span className="brand-name">Jigyasa Group Of Companies</span>
          <br />
          <span className="brand-tag">Jigyasa Infra Pvt Ltd</span>
        </span>
      </a>
      <nav className="modulebar" aria-label="Software modules">
        <div className="modulebar-inner">
          <ModuleButton module={{ id: "dashboard", label: "Dashboard" }} />
          {items.map((item) =>
            item.type === "module" ? (
              <ModuleButton module={item.module} key={item.module.id} />
            ) : (
              <SidebarGroup group={item} key={item.label} />
            ),
          )}
          <ModuleButton
            module={{ id: "change-password", label: "Change Password" }}
          />
          <button className="module-btn logout" data-action="logout">
            <NavigationIcon section="logout" />
            <span className="nav-label">Logout</span>
          </button>
        </div>
      </nav>
      <div className="sidebar-foot">
        <strong>ISO 9001:2015 CERTIFIED</strong>Baraulikhalilabad, Lucknow
      </div>
    </aside>
  );
}

function StaffHeader() {
  const portal = isAccount()
    ? "Jigyasa Accounts Portal"
    : isPartner()
      ? "Aarnex InfraTech Portal"
      : "Jigyasa Group Of Companies Staff Software";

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
              ISO 9001:2015 Certified — Baraulikhalilabad, Lucknow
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
              <button className="profile-logout" data-action="logout">
                Logout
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
          {children}
          <LinkedData />
        </main>
      </div>
    </div>
  );
}



