import { useEffect, useState, type SyntheticEvent } from "react";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types/auth";

export type AuthModalMode = "signin" | "signup";

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthModal({ isOpen, initialMode = "signin", onClose }: AuthModalProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("MEMBER");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setPassword("");
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  function switchMode(nextMode: AuthModalMode) {
    if (submitting) return;
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (mode === "signup") {
      if (cleanName.length < 2 || cleanName.length > 80) {
        setError("Full name must be between 2 and 80 characters.");
        return;
      }
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (mode === "signup" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (mode === "signin" && password.length === 0) {
      setError("Password is required.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        await login({ email: cleanEmail, password });
      } else {
        await register({
          name: cleanName,
          email: cleanEmail,
          password,
          role,
        });
      }
      setName("");
      setEmail("");
      setPassword("");
      setRole("MEMBER");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div className="modal-header">
          <h2 id="auth-modal-title">
            {mode === "signin" ? "Sign in to ClubHub" : "Create your ClubHub account"}
          </h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close authentication modal"
          >
            &times;
          </button>
        </div>

        <div className="modal-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`modal-tab${mode === "signin" ? " active" : ""}`}
            onClick={() => switchMode("signin")}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={`modal-tab${mode === "signup" ? " active" : ""}`}
            onClick={() => switchMode("signup")}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {mode === "signup" && (
            <label className="field">
              <span>Full name *</span>
              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nguyen Minh Anh"
                disabled={submitting}
              />
            </label>
          )}

          <label className="field">
            <span>Email *</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu.vn"
              disabled={submitting}
            />
          </label>

          <label className="field">
            <span>{mode === "signup" ? "Password (min 8 characters) *" : "Password *"}</span>
            <input
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
              disabled={submitting}
            />
          </label>

          {mode === "signup" && (
            <fieldset className="role-fieldset">
              <legend>Account role *</legend>
              <div className="role-picker">
                <label className={`role-option${role === "MEMBER" ? " selected" : ""}`}>
                  <input
                    type="radio"
                    name="role"
                    value="MEMBER"
                    checked={role === "MEMBER"}
                    onChange={() => setRole("MEMBER")}
                    disabled={submitting}
                  />
                  <div>
                    <strong>Member (Student)</strong>
                    <p>Browse clubs and events across campus.</p>
                  </div>
                </label>

                <label className={`role-option${role === "ORGANIZER" ? " selected" : ""}`}>
                  <input
                    type="radio"
                    name="role"
                    value="ORGANIZER"
                    checked={role === "ORGANIZER"}
                    onChange={() => setRole("ORGANIZER")}
                    disabled={submitting}
                  />
                  <div>
                    <strong>Organizer (Club Lead)</strong>
                    <p>Create and manage your own clubs and events.</p>
                  </div>
                </label>
              </div>
            </fieldset>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={submitting}>
              {submitting
                ? mode === "signin"
                  ? "Signing in..."
                  : "Creating account..."
                : mode === "signin"
                  ? "Sign In"
                  : "Sign Up"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
