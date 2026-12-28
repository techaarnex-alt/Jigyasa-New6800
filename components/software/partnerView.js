// Lets an administrator look at a partner's account exactly as that partner
// sees it. The administrator stays signed in as themselves: only the screens
// switch, the partner's password is not needed, and nothing can be changed.
import { state } from "./state.js";

const endpoint = "/api/sales-commission";

const viewingPartner = () => Boolean(state.viewAs);

const partnerAccountUrl = (id) => endpoint + "?viewAs=" + encodeURIComponent(id);

function showPartner(agent, permissions, returnTo) {
  state.viewAs = { user: state.user, agentId: agent.id, returnTo };
  state.user = {
    name: agent.name,
    username: agent.username,
    role: "Sales Agent",
    permissions,
  };
}

// Puts the administrator back and returns the section they came from.
function leavePartner() {
  const view = state.viewAs;
  state.viewAs = null;
  if (!view) return "";
  state.user = view.user;
  return view.returnTo;
}

// Every request made while a partner's account is open passes through here.
function partnerRequest(url, options = {}) {
  if (!viewingPartner()) return url;
  const method = (options.method || "GET").toUpperCase();
  if (url === endpoint && method === "GET")
    return partnerAccountUrl(state.viewAs.agentId);
  if (url === endpoint && method === "POST") {
    let action = "";
    try {
      action = JSON.parse(options.body).action;
    } catch {}
    if (action === "portal-file") return url;
  }
  throw new Error(
    "You are viewing this partner's account. Go back to admin to make changes.",
  );
}

export {
  viewingPartner,
  partnerAccountUrl,
  showPartner,
  leavePartner,
  partnerRequest,
};
