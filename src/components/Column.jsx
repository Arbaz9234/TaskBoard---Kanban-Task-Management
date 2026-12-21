import { useState } from "react";
import TaskCard from "./TaskCard";
import { assets } from "../assets/assets";
export default function Column({
  column,
  columnIndex,
  totalColumns,
  visibleTasks,
  taskNumberMap,
  isOwner,
  isFiltered,
  dragState,
  dropTarget,
  columnDropHighlight,
  isDraggingColumn,
  onRenameColumn,
  onMoveColumn,
  onDeleteColumn,
  onOpenCreateTask,
  onOpenTask,
  onTaskDragStart,
  onTaskDragEnd,
  onTaskDragOverCard,
  onTaskDropOnCard,
  onColumnBodyDragOver,
  onColumnBodyDrop,
  onColumnDragStart,
  onColumnDragEnd,
  onColumnHeaderDragOver,
  onColumnHeaderDrop,
}) {
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(column.name);
  const [savingName, setSavingName] = useState(false);

  const isLastColumn = columnIndex === totalColumns - 1;
  const isColumnEndDrop =
    dragState?.type === "task" &&
    dropTarget?.columnId === column.id &&
    dropTarget?.taskId === null;

  async function handleSaveRename(e) {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed || trimmed === column.name) {
      setNameInput(column.name);
      setEditingName(false);
      return;
    }
    setSavingName(true);
    try {
      await onRenameColumn(column.id, trimmed);
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  }

  return (
    <section
      onDragOver={(e) => onColumnHeaderDragOver(e, column.id)}
      onDrop={(e) => onColumnHeaderDrop(e, column.id)}
      className={`animate-fade-up flex max-h-full w-[min(17rem,calc(100vw-2rem))] shrink-0 flex-col rounded-2xl border bg-slate-100/90 transition-all duration-200 sm:w-80 dark:bg-slate-900/70 ${
        isDraggingColumn
          ? "scale-[0.97] opacity-40 shadow-none"
          : columnDropHighlight
            ? "scale-[1.01] border-indigo-500 shadow-lg shadow-indigo-500/15 ring-2 ring-indigo-500/30"
            : isColumnEndDrop
              ? "border-indigo-400 bg-indigo-50/50 shadow-md shadow-indigo-500/10 dark:border-indigo-500/70 dark:bg-indigo-950/25"
              : "border-slate-200/90 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
      }`}
    >
      {/* Column Header (draggable when not renaming) */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-2.5 py-2.5 sm:px-3.5 sm:py-3 dark:border-slate-800">
        {editingName ? (
          <form
            onSubmit={handleSaveRename}
            className="flex flex-1 items-center gap-1.5"
          >
            <input
              type="text"
              autoFocus
              disabled={savingName}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={handleSaveRename}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setNameInput(column.name);
                  setEditingName(false);
                }
              }}
              className="w-full rounded-md border border-indigo-400 bg-white px-2 py-1 text-sm font-semibold text-slate-900 outline-none dark:bg-slate-950 dark:text-white"
            />
          </form>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              draggable={!editingName}
              onDragStart={(e) => {
                e.stopPropagation();
                onColumnDragStart(e, column.id);
              }}
              onDragEnd={onColumnDragEnd}
              title="Drag column to reorder"
              className="cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:text-slate-300"
            >
              <assets.DragIcon className="h-4 w-4" />
            </span>

            <button
              type="button"
              title="Click to rename column"
              onClick={() => {
                setNameInput(column.name);
                setEditingName(true);
              }}
              className="truncate text-left text-sm font-bold text-slate-800 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
            >
              {column.name}
            </button>

            <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {isFiltered
                ? `${visibleTasks.length}/${column.tasks.length}`
                : column.tasks.length}
            </span>
          </div>
        )}

        {!editingName && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              title="Move column left"
              disabled={columnIndex === 0}
              onClick={() => onMoveColumn(column.id, columnIndex - 1)}
              className="rounded p-1 text-slate-500 transition hover:bg-slate-200/80 hover:text-slate-800 disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <assets.LessThanIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Move column right"
              disabled={columnIndex === totalColumns - 1}
              onClick={() => onMoveColumn(column.id, columnIndex + 1)}
              className="rounded p-1 text-slate-500 transition hover:bg-slate-200/80 hover:text-slate-800 disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <assets.GreaterThanIcon className="h-3.5 w-3.5" />
            </button>

            {isOwner && (
              <button
                type="button"
                title="Delete column"
                onClick={() => onDeleteColumn(column)}
                className="rounded p-1 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
              >
                <assets.DeleteIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tasks List & Drop Zone */}
      <div
        onDragOver={(e) => onColumnBodyDragOver(e, column.id)}
        onDrop={(e) => onColumnBodyDrop(e, column.id)}
        className="board-scroll flex min-h-24 flex-1 flex-col gap-2 sm:gap-2.5 overflow-y-auto p-2 sm:p-3"
      >
        {visibleTasks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300/90 px-4 py-8 text-center text-xs font-medium text-slate-400 dark:border-slate-700/80 dark:text-slate-500">
            {isFiltered
              ? "No matching tasks"
              : "No tasks yet — drop a card or add one below"}
          </div>
        ) : (
          visibleTasks.map((task) => {
            const indicator =
              dragState?.type === "task" &&
              dropTarget?.columnId === column.id &&
              dropTarget?.taskId === task.id
                ? dropTarget.position
                : null;

            return (
              <TaskCard
                key={task.id}
                task={task}
                taskNumber={taskNumberMap?.get(task.id)}
                isLastColumn={isLastColumn}
                isDragging={
                  dragState?.type === "task" && dragState?.taskId === task.id
                }
                dropIndicator={indicator}
                onOpenTask={onOpenTask}
                onDragStart={onTaskDragStart}
                onDragEnd={onTaskDragEnd}
                onDragOverCard={onTaskDragOverCard}
                onDropOnCard={onTaskDropOnCard}
              />
            );
          })
        )}
      </div>

      {/* Add Task Button Footer */}
      <div className="border-t border-slate-200/70 p-2 sm:p-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onOpenCreateTask(column.id)}
          className="group flex w-full items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-600 transition-all duration-150 hover:bg-slate-200/80 hover:text-indigo-600 active:scale-[0.98] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
        >
          <assets.PlusIcon className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
          Add a task
        </button>
      </div>
    </section>
  );
}
