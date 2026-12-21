import { getAvatarColor, getInitials } from "../lib/utils";

export default function Avatar({ name, size = "sm", title }) {
  const sizeClass =
    size === "xs"
      ? "h-6 w-6 text-[10px]"
      : size === "md"
        ? "h-8 w-8 text-xs"
        : "h-7 w-7 text-[11px]";

  return (
    <span
      title={title || name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white dark:ring-slate-900 ${sizeClass} ${getAvatarColor(name)}`}
    >
      {getInitials(name)}
    </span>
  );
}
