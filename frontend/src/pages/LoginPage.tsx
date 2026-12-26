import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Brain, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useAuth } from "../lib/auth";
import { apiRequest, ApiError } from "../lib/api";
import { ErrorAlert, NoticeAlert } from "../components/UiPrimitives";

function modeFromPath(pathname: string): "login" | "register" | "forgot" | "reset" {
  if (pathname.endsWith("/register")) return "register";
  if (pathname.endsWith("/forgot-password")) return "forgot";
  if (pathname.endsWith("/reset-password")) return "reset";
  return "login";
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(() => modeFromPath(location.pathname));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(modeFromPath(location.pathname));
  }, [location.pathname]);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || "/dashboard";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        navigate(from, { replace: true });
      } else if (mode === "register") {
        await apiRequest("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, full_name: fullName, password }),
        });
        setNotice("Account created with VIEWER role. You may now sign in.");
        setMode("login");
      } else if (mode === "forgot") {
        const res = await apiRequest<{ message: string; dev_reset_token?: string }>("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setNotice(res.dev_reset_token ? `${res.message} Dev token: ${res.dev_reset_token}` : res.message);
        if (res.dev_reset_token) setResetToken(res.dev_reset_token);
        setMode("reset");
      } else if (mode === "reset") {
        await apiRequest("/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ token: resetToken, new_password: password }),
        });
        setNotice("Password reset complete. Sign in with your new password.");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Authentication request failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0D151D] p-4">
      <div className="rs-card rs-page-enter w-full max-w-md p-6 shadow-2xl sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E04F45]/15 text-[#E04F45]">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[#F2F4F5]">RoadSafe AI</h1>
            <p className="text-xs text-[#A7B1BA]">HAKA Accident Severity &amp; Visual Analysis</p>
          </div>
        </div>

        {error && <div className="mb-4"><ErrorAlert message={error} /></div>}
        {notice && <div className="mb-4"><NoticeAlert message={notice} /></div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label htmlFor="auth-fullname" className="mb-1 block text-xs font-medium text-[#A7B1BA]">Full Name</label>
              <input
                id="auth-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rs-input w-full text-sm"
              />
            </div>
          )}

          {mode !== "reset" && (
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#A7B1BA]">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0BF]" aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@organization.org"
                  aria-invalid={Boolean(error)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rs-input w-full py-2.5 pl-10 pr-3 text-sm"
                />
              </div>
            </div>
          )}

          {mode === "reset" && (
            <div>
              <label htmlFor="auth-token" className="mb-1 block text-xs font-medium text-[#A7B1BA]">Reset Token</label>
              <input
                id="auth-token"
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="rs-input w-full text-sm"
              />
            </div>
          )}

          {mode !== "forgot" && (
            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#A7B1BA]">
                {mode === "reset" ? "New Password" : "Password"}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0BF]" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(error)}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rs-input w-full py-2.5 pl-10 pr-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#9FB0BF] hover:text-[#F2F4F5]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rs-btn-primary w-full py-2.5 text-sm disabled:opacity-50"
          >
            {submitting
              ? "Processing..."
              : mode === "login"
              ? "Sign In"
              : mode === "register"
              ? "Create Account"
              : mode === "forgot"
              ? "Request Reset Token"
              : "Update Password"}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-[#A7B1BA]">
          {mode !== "login" ? (
            <button type="button" onClick={() => setMode("login")} className="hover:text-[#F2F4F5]">
              Back to Sign In
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setMode("register")} className="hover:text-[#F2F4F5]">
                Register Account
              </button>
              <button type="button" onClick={() => setMode("forgot")} className="hover:text-[#F2F4F5]">
                Forgot Password?
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
