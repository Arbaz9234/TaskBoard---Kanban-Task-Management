export function getInitials(name) {
  if (!name) return "?";

  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Avatar background color palettes.
const AVATAR_PALETTES = [
  "bg-indigo-600 text-white",
  "bg-emerald-600 text-white",
  "bg-amber-600 text-white",
  "bg-rose-600 text-white",
  "bg-cyan-600 text-white",
  "bg-violet-600 text-white",
  "bg-teal-600 text-white",
];

// Generate a consistent avatar color from a name or ID.
export function getAvatarColor(seed = "") {
  const str = String(seed);

  let hash = 0;

  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }

  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

// Return today's date in local YYYY-MM-DD format.
export function getTodayLocalISO() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Check whether a task is overdue.
export function isTaskOverdue(task, isLastColumn) {
  if (!task?.dueDate || isLastColumn) {
    return false;
  }

  return task.dueDate < getTodayLocalISO();
}

// Format YYYY-MM-DD into a readable date.
export function formatDueDate(dateStr) {
  if (!dateStr) return "";

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);

  if (!match) return dateStr;

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Format SQLite timestamps for display.
export function formatTimestamp(ts) {
  if (!ts) return "";

  // SQLite CURRENT_TIMESTAMP is stored in UTC.
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ts)
    ? `${ts.replace(" ", "T")}Z`
    : ts;

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) {
    return ts;
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Priority badge styling configuration.
export const PRIORITY_CONFIG = {
  High: {
    label: "High",
    badgeClass:
      "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-400/25",
    dotClass: "bg-rose-500",
  },

  Medium: {
    label: "Medium",
    badgeClass:
      "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-400/25",
    dotClass: "bg-amber-500",
  },

  Low: {
    label: "Low",
    badgeClass:
      "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-400/25",
    dotClass: "bg-emerald-500",
  },
};
