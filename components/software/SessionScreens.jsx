import { PasswordToggle } from "./Icons.jsx";
import { StaffLogo } from "./StaffLogo.jsx";
import { renderScreen } from "./surface.js";
import { state } from "./state.js";
import { storageMode } from "../../features/local-storage/transport.js";

function LoginLayout({ story, points, label, title, description, children }) {
  return (
    <main className="login-page">
      <section className="login-aside">
        <div className="login-brand">
          <StaffLogo />
          <div>
            <div className="brand-name">Jigyasa Group Of Companies</div>
            <div className="brand-tag">Jigyasa Infra Pvt Ltd</div>
          </div>
        </div>
        <div className="login-copy">
          {story}
          <div className="login-points">
            {points.map(([name, detail]) => (
              <div className="login-point" key={name}>
                <strong>{name}</strong>
                {detail}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="login-wrap">
        <div className="login-card">
          <div className="eyebrow">{label}</div>
          <h2>{title}</h2>
          <p>{description}</p>
          {children}
          <a className="return-site" href="/">
            ← Return to public website
          </a>
        </div>
      </section>
    </main>
  );
}

function SetupScreen({ error }) {
  return (
    <LoginLayout
      story={
        <>
          <div className="eyebrow">SECURE FIRST-RUN SETUP</div>
          <h1>
            Set up your <em>real</em> administrator account.
          </h1>
          <p>
            This is a clean installation. Create the private administrator login
            that will manage staff access and company records.
          </p>
        </>
      }
      points={[
        ["Storage", storageMode === "local" ? "saved in this browser" : "server data file"],
        ["Secure", "hashed password"],
        ["Ready", "create staff access"],
      ]}
      label="INITIAL SETUP"
      title="Create administrator account"
      description="This is shown only once. Keep your login ID and password private."
    >
      <form id="setupForm">
        <div className="field">
          <label htmlFor="setup-name">Administrator name</label>
          <input
            id="setup-name"
            name="name"
            autoComplete="name"
            required
            maxLength="140"
            placeholder="Full name"
          />
        </div>
        <div className="field">
          <label htmlFor="setup-username">Login ID</label>
          <input
            id="setup-username"
            name="username"
            autoComplete="username"
            required
            pattern={"[a-zA-Z0-9._\\-]{3,80}"}
            placeholder="e.g. admin.lucknow"
          />
        </div>
        <div className="field password-field">
          <label htmlFor="setup-password">Password</label>
          <input
            id="setup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength="8"
            placeholder="8+ characters, upper, lower, number"
          />
          <PasswordToggle />
        </div>
        <div className="field password-field">
          <label htmlFor="setup-confirm-password">Confirm password</label>
          <input
            id="setup-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength="8"
            placeholder="Re-enter your password"
          />
          <PasswordToggle />
        </div>
        <button className="btn btn-gold" type="submit">
          Create administrator account
        </button>
        <div id="setupError" className="login-error">
          {error}
        </div>
      </form>
    </LoginLayout>
  );
}

function LoginScreen({ error }) {
  return (
    <LoginLayout
      story={
        <>
          <div className="eyebrow">REAL ESTATE COMPANY SOFTWARE</div>
          <h1>
            Plots, payments, and documents <em>in one place.</em>
          </h1>
          <p>
            Sign in with the private login ID and password issued for your work.
          </p>
        </>
      }
      points={[
        ["Admin", "all sections"],
        ["Sales", "buyers and bookings"],
        ["Accounts", "money, plots, and registry"],
      ]}
      label="LOGIN"
      title="Open your work area"
      description={storageMode === "local" ? "Sign in to an account saved in this browser. Your role opens the sections assigned to you." : "Your login automatically opens the sections assigned to your role."}
    >
      <form id="loginForm">
        <div className="field">
          <label htmlFor="username">Login ID</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            required
            placeholder="Enter your login ID"
          />
        </div>
        <div className="field password-field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter your password"
          />
          <PasswordToggle />
        </div>
        <button className="btn btn-gold" type="submit">
          Login
        </button>
        <div id="loginError" className="login-error">
          {error}
        </div>
      </form>
    </LoginLayout>
  );
}

export function renderLogin(error = "") {
  renderScreen(
    state.setupRequired ? (
      <SetupScreen error={error} />
    ) : (
      <LoginScreen error={error} />
    ),
  );
}
