import { PRIORITY_CONFIG, formatDueDate, isTaskOverdue } from "../lib/utils";
import Avatar from "./Avatar";
import { assets } from "../assets/assets";
export default function TaskCard({
  task,
  taskNumber,
  isLastColumn,
  isDragging,
  dropIndicator,
  onOpenTask,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropOnCard,
}) {
  const priority = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.Medium;
  const overdue = isTaskOverdue(task, isLastColumn);

  return (
    <div className="relative">
      {dropIndicator === "before" && (
        <div className="animate-drop-line pointer-events-none absolute -top-1.5 right-0 left-0 z-10 h-1 rounded-full bg-indigo-500 shadow-sm shadow-indigo-500/50" />
      )}

      <article
        draggable
        onDragStart={(e) => onDragStart(e, task)}
        onDragEnd={onDragEnd}
        onDragOver={(e) => onDragOverCard(e, task)}
        onDrop={(e) => onDropOnCard(e, task)}
        onClick={() => onOpenTask(task.id)}
        className={`group animate-fade-up cursor-pointer rounded-xl border p-2.5 sm:p-3.5 shadow-xs transition-all duration-200 select-none active:scale-[0.99] ${
          isDragging
            ? "scale-[0.97] border-indigo-400 opacity-40 shadow-none dark:border-indigo-500"
            : overdue
              ? "border-rose-300 bg-rose-50/70 hover:-translate-y-0.5 hover:border-rose-400 hover:shadow-md hover:shadow-rose-500/10 dark:border-rose-800/80 dark:bg-rose-950/30 dark:hover:border-rose-600 dark:hover:shadow-rose-950/40"
              : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-500/10 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60 dark:hover:shadow-black/40"
        }`}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {taskNumber && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                #{taskNumber}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${priority.badgeClass}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${priority.dotClass}`}
              />
              {priority.label}
            </span>
          </div>

          {overdue && (
            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Overdue
            </span>
          )}
        </div>

        <h4 className="text-[13px] sm:text-sm font-semibold leading-snug text-slate-900 transition-colors duration-150 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
          {task.title}
        </h4>

        {task.description && (
          <p className="mt-1 line-clamp-2 text-[11px] sm:text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {task.description}
          </p>
        )}

        <div className="mt-2 sm:mt-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {task.dueDate && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium ${
                  overdue
                    ? "bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <assets.CalendarIcon className="h-3.5 w-3.5" />
                {formatDueDate(task.dueDate)}
              </span>
            )}

            {task.commentCount > 0 && (
              <span
                title={`${task.commentCount} comment${task.commentCount === 1 ? "" : "s"}`}
                className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"
              >
                <assets.ChatIcon className="h-3.5 w-3.5" />
                {task.commentCount}
              </span>
            )}
          </div>

          {task.assigneeName && (
            <Avatar
              name={task.assigneeName}
              size="xs"
              title={`Assigned to ${task.assigneeName}`}
            />
          )}
        </div>
      </article>

      {dropIndicator === "after" && (
        <div className="animate-drop-line pointer-events-none absolute right-0 -bottom-1.5 left-0 z-10 h-1 rounded-full bg-indigo-500 shadow-sm shadow-indigo-500/50" />
      )}
    </div>
  );
}
