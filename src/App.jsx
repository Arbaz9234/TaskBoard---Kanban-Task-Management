import { useCallback, useEffect, useState } from "react";

import AuthView from "./components/AuthView";
import Navbar from "./components/Navbar";

import {
  api,
  clearToken,
  getToken,
  setToken,
  setUnauthorizedHandler,
} from "./lib/api";

import DashboardView from "./components/DashboardView";

const THEME_KEY = "taskboard_theme";

// Convert browser URL into application route state.
function parseRoute(pathname) {
  if (pathname === "/register") {
    return { view: "register" };
  }

  if (pathname === "/login") {
    return { view: "login" };
  }

  const boardMatch = /^\/boards\/(\d+)$/.exec(pathname);

  if (boardMatch) {
    return {
      view: "board",
      boardId: Number(boardMatch[1]),
    };
  }

  return { view: "dashboard" };
}

// Determine the initial route based on authentication.
function getInitialRoute() {
  const parsed = parseRoute(window.location.pathname);

  if (!getToken() && parsed.view !== "register") {
    return { view: "login" };
  }

  return parsed;
}

export default function App() {
  const [user, setUser] = useState(null);

  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getToken()));

  const [route, setRoute] = useState(getInitialRoute);

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem(THEME_KEY) === "dark",
  );

  // Apply and persist the selected theme.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);

    localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
  }, [darkMode]);

  // Navigate without reloading the application.
  const navigate = useCallback((path, { replace = false } = {}) => {
    if (window.location.pathname !== path) {
      if (replace) {
        window.history.replaceState(null, "", path);
      } else {
        window.history.pushState(null, "", path);
      }
    }

    setRoute(parseRoute(path));
  }, []);

  // Handle browser back and forward buttons.
  useEffect(() => {
    function handlePopState() {
      setRoute(parseRoute(window.location.pathname));
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  // Logout the current user.
  const handleLogout = useCallback(() => {
    clearToken();
    setUser(null);

    navigate("/login", { replace: true });
  }, [navigate]);

  // Handle unauthorized API responses globally.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken();
      setUser(null);

      navigate("/login", { replace: true });
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [navigate]);

  // Restore the session when the application loads.
  useEffect(() => {
    const token = getToken();

    if (!token) {
      if (
        window.location.pathname !== "/login" &&
        window.location.pathname !== "/register"
      ) {
        window.history.replaceState(null, "", "/login");
      }

      return undefined;
    }

    let cancelled = false;

    api.auth
      .me()
      .then((res) => {
        if (cancelled) return;

        setUser(res.user);

        const current = parseRoute(window.location.pathname);

        if (current.view === "login" || current.view === "register") {
          window.history.replaceState(null, "", "/");
          setRoute({ view: "dashboard" });
        }
      })
      .catch(() => {
        if (cancelled) return;

        clearToken();
        setUser(null);

        window.history.replaceState(null, "", "/login");
        setRoute({ view: "login" });
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingAuth(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Called after successful login or registration.
  function handleAuthSuccess({ token, user: authUser }) {
    setToken(token);
    setUser(authUser);

    navigate("/", { replace: true });
  }

  // Display session restoration screen.
  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          Restoring session...
        </div>
      </div>
    );
  }

  // Display login or registration when not authenticated.
  if (!user) {
    const authMode = route.view === "register" ? "register" : "login";

    return (
      <AuthView
        key={authMode}
        mode={authMode}
        onModeChange={(nextMode) =>
          navigate(nextMode === "register" ? "/register" : "/login")
        }
        onAuthSuccess={handleAuthSuccess}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />
    );
  }

  // Authenticated application shell.
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navbar
        user={user}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onLogout={handleLogout}
        onNavigateDashboard={() => navigate("/")}
      />

      {route.view === "board" && route.boardId ? (
        <main className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h1 className="text-xl font-bold">Board ID: {route.boardId}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              BoardView will be built .
            </p>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Back to Dashboard
            </button>
          </div>
        </main>
      ) : (
        <DashboardView onOpenBoard={(id) => navigate(`/boards/${id}`)} />
      )}
    </div>
  );
}
