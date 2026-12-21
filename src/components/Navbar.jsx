import Avatar from "./Avatar";
import { assets } from "../assets/assets";

export default function Navbar({
  user,
  darkMode,
  onToggleDarkMode,
  onLogout,
  onNavigateDashboard,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Branding and dashboard navigation */}
        <button
          type="button"
          onClick={onNavigateDashboard}
          className="group flex items-center gap-2.5 rounded-lg py-1 text-left transition-opacity duration-200 hover:opacity-90 active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-xs transition-all duration-200 group-hover:scale-105 group-hover:shadow-md group-hover:shadow-indigo-500/30">
            <assets.TaskBoardIcon className="h-4.5 w-4.5" />
          </span>

          <div>
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              TaskBoard
            </span>

            <span className="ml-2 hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 sm:inline-block dark:bg-slate-800 dark:text-slate-400">
              Kanban
            </span>
          </div>
        </button>

        {/* User actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={
              darkMode ? "Switch to light mode" : "Switch to dark mode"
            }
            className="group flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-slate-50 hover:text-indigo-600 hover:shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-slate-700 dark:hover:text-amber-300"
          >
            {darkMode ? (
              <span className="text-lg" aria-hidden="true">
                ☀
              </span>
            ) : (
              <span className="text-lg" aria-hidden="true">
                ☾
              </span>
            )}
          </button>

          {user && (
            <>
              {/* User information */}
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-3 sm:flex dark:border-slate-700 dark:bg-slate-800/80">
                <Avatar name={user.name} size="xs" />

                <div className="leading-tight">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {user.name}
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {user.email}
                  </div>
                </div>
              </div>

              {/* Logout */}
              <button
                type="button"
                onClick={onLogout}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 hover:shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                Log out
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
