import { AdminAccessSkeleton } from './Skeleton';
import React, { useState } from "react";
import { useQuery, useConvexAuth } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "../../convex/_generated/api";
import ProductNumberInitializer from "./ProductNumberInitializer";

function Login({ themeToggle }) {
  const { signIn } = useAuthActions();

  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const form = new FormData();
      form.set("email", email.trim());
      form.set("password", password);
      form.set("flow", signup ? "signUp" : "signIn");
      if (signup) form.set("setupCode", setupCode);

      await signIn("password", form);
    } catch {
      setError(signup ? "Account creation failed. Check your details and try again." : "Sign-in failed. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ladmin-auth">
      <div className="ladmin-login-card">
        <div className="ladmin-auth-tools">{themeToggle}</div>
        <div className="ladmin-brand">
          <h1>LUSTRIA</h1>
          <span>ADMINISTRATION</span>
        </div>

        <div className="ladmin-login-heading">
          <h2>{signup ? "Set up an account" : "Admin sign-in"}</h2>
          <p>
            Sign in to manage your jewellery collection.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="ladmin-login-form">
          <label htmlFor="admin-email">Email Address</label>
          <input
            id="admin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@example.com"
          />

          {signup && <>
            <label htmlFor="admin-setup-code">Setup code</label>
            <input id="admin-setup-code" type="password" autoComplete="off" required minLength={32}
              value={setupCode} onChange={event => setSetupCode(event.target.value)} />
          </>}

          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            required
            minLength={8}
            autoComplete={signup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />

          {error && <p className="ladmin-error" role="alert">{error}</p>}

          <button
            type="submit"
            className="ladmin-primary"
            disabled={busy}
          >
            {busy
              ? "Please wait..."
              : signup
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>

        <button
          type="button"
          className="ladmin-link-button"
          onClick={() => {
            setSignup(!signup);
            setError("");
            setPassword("");
            setSetupCode("");
          }}
        >
          {signup
            ? "Already have an account? Sign in"
            : "Set up an account"}
        </button>

        <a href="/" className="ladmin-return">
          Return to Website
        </a>
      </div>
    </div>
  );
}

// ==========================================
// ACCESS DENIED
// ==========================================

function AccessDenied({ themeToggle }) {
  const { signOut } = useAuthActions();
  const userId = useQuery(api.products.currentUserId);

  return (
    <div className="ladmin-auth">
      <div className="ladmin-login-card">
        <div className="ladmin-auth-tools">{themeToggle}</div>
        <div className="ladmin-brand">
          <h1>LUSTRIA</h1>
          <span>ADMINISTRATION</span>
        </div>

        <div className="ladmin-login-heading">
          <span className="ladmin-eyebrow">ACCOUNT PENDING</span>
          <h2>Access Restricted</h2>
          <p>
            Your account is authenticated, but it has not been
            approved as a Lustria administrator.
          </p>
          <p>
            Share the account ID below with the person who manages admin access.
          </p>
          {userId && <p>Account ID <code>{userId}</code></p>}
        </div>

        <button
          className="ladmin-primary"
          onClick={() => signOut()}
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}

// ==========================================
// ERROR BOUNDARY
// ==========================================

class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="ladmin-auth">
          <div className="ladmin-login-card">
            <div className="ladmin-auth-tools">{this.props.themeToggle}</div>
            <div className="ladmin-brand">
              <h1>LUSTRIA</h1>
              <span>ADMINISTRATION</span>
            </div>

            <h2>Admin Service Unavailable</h2>
            <p className="ladmin-error" role="alert">The admin panel could not load. Try again in a moment.</p>

            <button
              className="ladmin-primary"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// ==========================================
// ADMIN ACCESS
// ==========================================

function AuthorizedAdmin({ children, themeToggle }) {
  const { isLoading, isAuthenticated } = useConvexAuth();

  const isAdmin = useQuery(
    api.products.adminStatus,
    isAuthenticated ? {} : "skip"
  );

  if (isLoading) {
    return <AdminAccessSkeleton />;
  }

  if (!isAuthenticated) return <Login themeToggle={themeToggle} />;

  if (isAdmin === undefined) {
    return <AdminAccessSkeleton label="Checking administrator permissions…" />;
  }

  if (!isAdmin) return <AccessDenied themeToggle={themeToggle} />;

  return <><ProductNumberInitializer />{children}</>;
}

export default function AdminAccess({ children, themeToggle }) {
  return <AdminErrorBoundary themeToggle={themeToggle}><AuthorizedAdmin themeToggle={themeToggle}>{children}</AuthorizedAdmin></AdminErrorBoundary>;
}
