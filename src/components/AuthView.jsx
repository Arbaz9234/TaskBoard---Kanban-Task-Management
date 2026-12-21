import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { assets } from "../assets/assets";

export default function AuthView({
  mode = "login",
  onModeChange,
  onAuthSuccess,
  darkMode,
  onToggleDarkMode,
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [recentUsers, setRecentUsers] = useState([]);

  const passwordInputRef = useRef(null);

  const isRegister = mode === "register";

  // Fetch recent users for quick login.
  useEffect(() => {
    if (isRegister) return undefined;

    let cancelled = false;

    api.auth
      .recentUsers()
      .then((res) => {
        if (!cancelled) {
          setRecentUsers(res.users || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRecentUsers([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isRegister]);

  // Reset form when switching authentication modes.
  function switchMode(nextMode) {
    if (nextMode === mode) return;

    setName("");
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setError("");

    onModeChange(nextMode);
  }

  // Handle login and registration.
  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (isRegister && trimmedName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (isRegister && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const response = isRegister
        ? await api.auth.register({
            name: trimmedName,
            email: trimmedEmail,
            password,
          })
        : await api.auth.login({
            email: trimmedEmail,
            password,
          });

      onAuthSuccess(response);
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  // Fill email when selecting a recent account.
  function handleSelectRecentUser(account) {
    setError("");
    setEmail(account.email);
    setPassword("");
    passwordInputRef.current?.focus();
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-slate-50 px-4 py-8 dark:bg-slate-950">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />

      {/* Header */}
      <div className="relative mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm shadow-indigo-500/25">
            <assets.TaskBoardIcon className="h-5 w-5" />
          </span>

          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            TaskBoard
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label="Toggle theme"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-slate-100 hover:shadow-xs active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-slate-800"
        >
          {darkMode ? (
            <span aria-hidden="true">☀️</span>
          ) : (
            <span aria-hidden="true">🌙</span>
          )}
        </button>
      </div>

      {/* Authentication card */}
      <div className="relative mx-auto my-auto w-full max-w-md pt-6">
        <div className="animate-panel-in rounded-2xl border border-slate-200/90 bg-white/95 p-7 shadow-lg shadow-slate-900/5 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/30">
          {/* Heading */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isRegister ? "Create your account" : "Sign in to TaskBoard"}
            </h1>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {isRegister
                ? "Start organizing boards, columns, and tasks with your team."
                : "Manage your Kanban boards, tasks, and team collaboration."}
            </p>
          </div>

          {/* Login/Register tabs */}
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                !isRegister
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Sign in
            </button>

            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                isRegister
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Create account
            </button>
          </div>

          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Authentication form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name field */}
            {isRegister && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Full Name
                </label>

                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Arbaz Tahir"
                  autoComplete="name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>
            )}

            {/* Email field */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Email Address
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                required
              />
            </div>

            {/* Password field */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Password
              </label>

              <div className="relative">
                <input
                  ref={passwordInputRef}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete={
                    isRegister ? "new-password" : "current-password"
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <assets.EyeOffIcon className="h-4 w-4" />
                  ) : (
                    <assets.EyeIcon className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm password */}
            {isRegister && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Confirm Password
                </label>

                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    required
                  />

                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    title={
                      showConfirmPassword ? "Hide password" : "Show password"
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    {showConfirmPassword ? (
                      <assets.EyeOffIcon className="h-4 w-4" />
                    ) : (
                      <assets.EyeIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-500/25 active:scale-[0.98] disabled:opacity-60"
            >
              {submitting
                ? "Please wait..."
                : isRegister
                  ? "Create Account"
                  : "Sign In"}
            </button>
          </form>

          {/* Recent users */}
          {!isRegister && recentUsers.length > 0 && (
            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <p className="mb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                Quick login (recent users — select to fill email):
              </p>

              <div
                className={`grid grid-cols-1 gap-2 ${recentUsers.length > 1 ? "sm:grid-cols-2" : ""}`}
              >
                {recentUsers.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSelectRecentUser(account)}
                    className={`rounded-lg border px-3 py-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50/70 hover:shadow-xs active:scale-[0.98] disabled:opacity-60 dark:hover:border-indigo-500/60 dark:hover:bg-slate-800 ${
                      email === account.email
                        ? "border-indigo-400 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/30"
                        : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70"
                    }`}
                  >
                    <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {account.name}
                    </div>

                    <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {account.email}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
