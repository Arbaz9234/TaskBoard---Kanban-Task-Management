import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { isTaskOverdue } from "../lib/utils";
import Avatar from "./Avatar";
import Column from "./Column";
import ConfirmModal from "./ConfirmModal";
import CreateTaskModal from "./CreateTaskModal";
import MembersModal from "./MembersModal";
import TaskModal from "./TaskModal";

export default function BoardView({ boardId, currentUser, onBackToDashboard }) {
  const [board, setBoard] = useState(null);
  const [columns, setColumns] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [matchingIds, setMatchingIds] = useState(null);
  const [filtering, setFiltering] = useState(false);

  // Add column UI
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  const [creatingColumn, setCreatingColumn] = useState(false);

  // Modals
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [createTaskColumnId, setCreateTaskColumnId] = useState(null);
  const [membersOpen, setMembersOpen] = useState(false);

  // Edit / Delete board modals (owner only)
  const [editBoardOpen, setEditBoardOpen] = useState(false);
  const [editBoardName, setEditBoardName] = useState("");
  const [editBoardDesc, setEditBoardDesc] = useState("");
  const [savingBoard, setSavingBoard] = useState(false);
  const [deleteBoardOpen, setDeleteBoardOpen] = useState(false);
  const [deletingBoard, setDeletingBoard] = useState(false);

  // Delete column modal
  const [deleteColumnTarget, setDeleteColumnTarget] = useState(null);
  const [deletingColumn, setDeletingColumn] = useState(false);
  const [deleteColumnError, setDeleteColumnError] = useState("");
  // HTML5 Drag & Drop state
  const [dragState, setDragState] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [columnDropTargetId, setColumnDropTargetId] = useState(null);
  const isFiltered = Boolean(
    searchQuery.trim() || priorityFilter || assigneeFilter,
  );

  const fetchBoard = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setLoadError("");
      try {
        const data = await api.boards.get(boardId);
        setBoard(data.board);
        setColumns(data.columns || []);
        setMembers(data.members || []);
      } catch (err) {
        setLoadError(err.message || "Unable to load board.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [boardId],
  );

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  const runFilterQuery = useCallback(async () => {
    const search = searchQuery.trim();

    if (!search && !priorityFilter && !assigneeFilter) {
      setMatchingIds(null);
      return;
    }

    setFiltering(true);
    setActionError("");

    try {
      const res = await api.tasks.search(boardId, {
        search,
        priority: priorityFilter,
        assigneeId: assigneeFilter === "me" ? currentUser.id : assigneeFilter,
      });

      setMatchingIds(new Set((res.tasks || []).map((task) => task.id)));
    } catch (err) {
      setActionError(err.message || "Search failed.");
    } finally {
      setFiltering(false);
    }
  }, [boardId, searchQuery, priorityFilter, assigneeFilter, currentUser.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      runFilterQuery();
    }, 150);
    return () => clearTimeout(timer);
  }, [runFilterQuery, columns]);

  const taskNumberMap = useMemo(() => {
    const map = new Map();
    let seq = 1;
    columns.forEach((col) => {
      col.tasks.forEach((task) => {
        map.set(task.id, seq);
        seq += 1;
      });
    });
    return map;
  }, [columns]);

  const stats = useMemo(() => {
    let total = 0;
    let overdue = 0;
    columns.forEach((col, index) => {
      const isLast = index === columns.length - 1;
      col.tasks.forEach((task) => {
        total += 1;
        if (isTaskOverdue(task, isLast)) overdue += 1;
      });
    });
    return { total, overdue };
  }, [columns]);

  const isOwner = board?.role === "owner";

  async function handleAddColumn(e) {
    e.preventDefault();
    const name = newColumnName.trim();
    if (!name) return;
    setCreatingColumn(true);
    setActionError("");
    try {
      await api.columns.create(boardId, name);
      setNewColumnName("");
      setAddingColumn(false);
      await fetchBoard({ silent: true });
    } catch (err) {
      setActionError(err.message || "Could not add column.");
    } finally {
      setCreatingColumn(false);
    }
  }

  async function handleRenameColumn(columnId, name) {
    setActionError("");
    try {
      await api.columns.update(columnId, { name });
      await fetchBoard({ silent: true });
    } catch (err) {
      setActionError(err.message || "Could not rename column.");
    }
  }

  async function handleMoveColumn(columnId, targetIndex) {
    if (targetIndex < 0 || targetIndex >= columns.length) return;
    setActionError("");
    try {
      await api.columns.move(columnId, targetIndex);
      await fetchBoard({ silent: true });
    } catch (err) {
      setActionError(err.message || "Could not reorder column.");
    }
  }

  async function handleConfirmDeleteColumn() {
    if (!deleteColumnTarget) return;
    setDeletingColumn(true);
    setDeleteColumnError("");
    try {
      await api.columns.remove(deleteColumnTarget.id);
      setDeleteColumnTarget(null);
      await fetchBoard({ silent: true });
    } catch (err) {
      setDeleteColumnError(err.message || "Could not delete column.");
    } finally {
      setDeletingColumn(false);
    }
  }

  async function commitTaskMove(
    taskId,
    fromColumnId,
    targetColumnId,
    insertIndex,
  ) {
    const previousColumns = columns;

    // Optimistic state update
    setColumns((prev) => {
      let movedTask = null;
      const stripped = prev.map((col) => {
        if (col.id !== fromColumnId) return col;
        const found = col.tasks.find((t) => t.id === taskId);
        if (found) movedTask = { ...found, columnId: targetColumnId };
        return { ...col, tasks: col.tasks.filter((t) => t.id !== taskId) };
      });
      if (!movedTask) return prev;

      return stripped.map((col) => {
        if (col.id !== targetColumnId) return col;
        const nextTasks = [...col.tasks];
        const safeIdx = Math.max(0, Math.min(insertIndex, nextTasks.length));
        nextTasks.splice(safeIdx, 0, movedTask);
        return { ...col, tasks: nextTasks };
      });
    });

    setActionError("");
    try {
      await api.tasks.move(taskId, targetColumnId, insertIndex);
      await fetchBoard({ silent: true });
    } catch (err) {
      setColumns(previousColumns);
      setActionError(err.message || "Could not move task.");
    }
  }

  // Task drag handlers
  function handleTaskDragStart(e, task) {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(task.id));
    setDragState({
      type: "task",
      taskId: task.id,
      fromColumnId: task.columnId,
    });
  }

  function clearDragState() {
    setDragState(null);
    setDropTarget(null);
    setColumnDropTargetId(null);
  }

  function handleTaskDragOverCard(e, targetTask) {
    if (dragState?.type !== "task") return;
    if (dragState.taskId === targetTask.id) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";

    const rect = e.currentTarget.getBoundingClientRect();
    const position =
      e.clientY < rect.top + rect.height / 2 ? "before" : "after";

    setDropTarget((prev) => {
      if (
        prev &&
        prev.columnId === targetTask.columnId &&
        prev.taskId === targetTask.id &&
        prev.position === position
      ) {
        return prev;
      }
      return { columnId: targetTask.columnId, taskId: targetTask.id, position };
    });
  }

  function handleTaskDropOnCard(e, targetTask) {
    if (dragState?.type !== "task") return;
    if (dragState.taskId === targetTask.id) {
      clearDragState();
      return;
    }
    e.preventDefault();
    e.stopPropagation();

    const { taskId, fromColumnId } = dragState;
    const rect = e.currentTarget.getBoundingClientRect();
    const position =
      e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    const targetCol = columns.find((c) => c.id === targetTask.columnId);
    clearDragState();

    if (!targetCol) return;
    const originalIdx =
      fromColumnId === targetCol.id
        ? targetCol.tasks.findIndex((t) => t.id === taskId)
        : -1;
    const filteredTasks = targetCol.tasks.filter((t) => t.id !== taskId);
    const targetIdx = filteredTasks.findIndex((t) => t.id === targetTask.id);
    const insertIndex =
      targetIdx === -1
        ? filteredTasks.length
        : position === "before"
          ? targetIdx
          : targetIdx + 1;

    if (fromColumnId === targetCol.id && insertIndex === originalIdx) return;
    commitTaskMove(taskId, fromColumnId, targetCol.id, insertIndex);
  }

  function handleColumnBodyDragOver(e, columnId) {
    if (dragState?.type !== "task") return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTarget((prev) => {
      if (prev && prev.columnId === columnId && prev.taskId === null)
        return prev;
      return { columnId, taskId: null, position: "end" };
    });
  }

  function handleColumnBodyDrop(e, columnId) {
    if (dragState?.type !== "task") return;
    e.preventDefault();
    e.stopPropagation();

    const { taskId, fromColumnId } = dragState;
    const targetCol = columns.find((c) => c.id === columnId);
    clearDragState();

    if (!targetCol) return;
    const filteredTasks = targetCol.tasks.filter((t) => t.id !== taskId);
    const insertIndex = filteredTasks.length;

    if (fromColumnId === columnId) {
      const originalIdx = targetCol.tasks.findIndex((t) => t.id === taskId);
      if (originalIdx === insertIndex) return;
    }
    commitTaskMove(taskId, fromColumnId, columnId, insertIndex);
  }

  // Column drag handlers
  function handleColumnDragStart(e, columnId) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `col:${columnId}`);
    setDragState({ type: "column", columnId });
  }

  function handleColumnHeaderDragOver(e, targetColumnId) {
    if (dragState?.type !== "column" || dragState.columnId === targetColumnId)
      return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setColumnDropTargetId(targetColumnId);
  }

  function handleColumnHeaderDrop(e, targetColumnId) {
    if (dragState?.type !== "column") return;
    e.preventDefault();
    const draggedColId = dragState.columnId;
    clearDragState();

    if (draggedColId === targetColumnId) return;
    const targetIndex = columns.findIndex((c) => c.id === targetColumnId);
    if (targetIndex !== -1) {
      handleMoveColumn(draggedColId, targetIndex);
    }
  }

  async function handleSaveBoardDetails(e) {
    e.preventDefault();
    const name = editBoardName.trim();
    if (!name) return;
    setSavingBoard(true);
    try {
      await api.boards.update(boardId, {
        name,
        description: editBoardDesc.trim(),
      });
      setEditBoardOpen(false);
      await fetchBoard({ silent: true });
    } catch (err) {
      setActionError(err.message || "Could not update board.");
    } finally {
      setSavingBoard(false);
    }
  }

  async function handleDeleteBoard() {
    setDeletingBoard(true);
    try {
      await api.boards.remove(boardId);
      onBackToDashboard();
    } catch (err) {
      setActionError(err.message || "Could not delete board.");
      setDeletingBoard(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="mt-6 flex gap-4 overflow-hidden">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-96 w-80 shrink-0 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
            />
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 shadow-sm dark:border-rose-900/50 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Cannot open board
          </h2>
          <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">
            {loadError}
          </p>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
      {/* Board Header */}
      <div className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="group mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:text-indigo-600 hover:shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
            >
              <svg
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Boards
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {board?.boardNumber > 0 && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Board #{board.boardNumber}
                  </span>
                )}
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {board?.name}
                </h1>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                    isOwner
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {board?.role}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {stats.total} {stats.total === 1 ? "task" : "tasks"}
                  {stats.overdue > 0 ? ` • ${stats.overdue} overdue` : ""}
                </span>
              </div>
              {board?.description && (
                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                  {board.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center -space-x-1.5">
              {members.slice(0, 5).map((member) => (
                <div
                  key={member.userId}
                  className="transition-transform duration-150 hover:z-10 hover:-translate-y-0.5 hover:scale-110"
                >
                  <Avatar
                    name={member.name}
                    size="sm"
                    title={`${member.name} (${member.role})`}
                  />
                </div>
              ))}
              {members.length > 5 && (
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900">
                  +{members.length - 5}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMembersOpen(true)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-slate-50 hover:shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-slate-700"
            >
              Members ({members.length})
            </button>

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditBoardName(board.name);
                    setEditBoardDesc(board.description || "");
                    setEditBoardOpen(true);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-slate-50 hover:shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-slate-700"
                >
                  Edit Board
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteBoardOpen(true)}
                  className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition-all duration-150 hover:-translate-y-0.5 hover:border-rose-300 hover:bg-rose-50 hover:shadow-xs active:scale-95 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mx-auto mt-3 flex max-w-7xl flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <svg
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks by title or description..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:focus:bg-slate-950"
            />
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Assignees</option>
            <option value="me">My Tasks</option>
            {members.map((m) => (
              <option key={m.userId} value={String(m.userId)}>
                {m.name}
              </option>
            ))}
          </select>

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setPriorityFilter("");
                setAssigneeFilter("");
              }}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
            >
              Clear filters
            </button>
          )}

          {filtering && (
            <span className="text-[11px] text-slate-400">Filtering...</span>
          )}
        </div>
      </div>

      {actionError && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 sm:mx-6 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="ml-4 font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Horizontal Columns Canvas */}
      <div className="board-scroll min-w-0 flex-1 overflow-x-auto overflow-y-hidden p-2 sm:p-6">
        <div className="flex h-full items-start gap-4">
          {columns.map((column, index) => {
            const visibleTasks =
              isFiltered && matchingIds
                ? column.tasks.filter((t) => matchingIds.has(t.id))
                : column.tasks;

            return (
              <Column
                key={column.id}
                column={column}
                columnIndex={index}
                totalColumns={columns.length}
                visibleTasks={visibleTasks}
                taskNumberMap={taskNumberMap}
                isOwner={isOwner}
                isFiltered={isFiltered}
                dragState={dragState}
                dropTarget={dropTarget}
                columnDropHighlight={
                  dragState?.type === "column" &&
                  columnDropTargetId === column.id
                }
                isDraggingColumn={
                  dragState?.type === "column" &&
                  dragState.columnId === column.id
                }
                onRenameColumn={handleRenameColumn}
                onMoveColumn={handleMoveColumn}
                onDeleteColumn={(col) => {
                  setDeleteColumnError("");
                  setDeleteColumnTarget(col);
                }}
                onOpenCreateTask={(colId) => setCreateTaskColumnId(colId)}
                onOpenTask={(id) => setActiveTaskId(id)}
                onTaskDragStart={handleTaskDragStart}
                onTaskDragEnd={clearDragState}
                onTaskDragOverCard={handleTaskDragOverCard}
                onTaskDropOnCard={handleTaskDropOnCard}
                onColumnBodyDragOver={handleColumnBodyDragOver}
                onColumnBodyDrop={handleColumnBodyDrop}
                onColumnDragStart={handleColumnDragStart}
                onColumnDragEnd={clearDragState}
                onColumnHeaderDragOver={handleColumnHeaderDragOver}
                onColumnHeaderDrop={handleColumnHeaderDrop}
              />
            );
          })}

          {/* Add Column Control */}
          <div className="w-[min(17rem,calc(100vw-2rem))] shrink-0 sm:w-72">
            {addingColumn ? (
              <form
                onSubmit={handleAddColumn}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <input
                  type="text"
                  autoFocus
                  disabled={creatingColumn}
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setAddingColumn(false);
                      setNewColumnName("");
                    }
                  }}
                  placeholder="Column title (e.g. Review)..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={creatingColumn || !newColumnName.trim()}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {creatingColumn ? "Adding..." : "Add Column"}
                  </button>
                  <button
                    type="button"
                    disabled={creatingColumn}
                    onClick={() => {
                      setAddingColumn(false);
                      setNewColumnName("");
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingColumn(true)}
                className="group flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-3.5 text-sm font-semibold text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-white hover:text-indigo-600 hover:shadow-md hover:shadow-indigo-500/10 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400 dark:hover:border-indigo-500/60 dark:hover:bg-slate-900 dark:hover:text-indigo-400"
              >
                <svg
                  className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Add Column
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Create Task Modal */}
      {createTaskColumnId !== null && (
        <CreateTaskModal
          key={createTaskColumnId}
          open
          initialColumnId={createTaskColumnId}
          columns={columns}
          members={members}
          nextTaskNumber={stats.total + 1}
          onClose={() => setCreateTaskColumnId(null)}
          onTaskCreated={() => {
            setCreateTaskColumnId(null);
            fetchBoard({ silent: true });
          }}
        />
      )}

      {/* Task Detail Modal */}
      {activeTaskId && (
        <TaskModal
          taskId={activeTaskId}
          taskNumber={taskNumberMap.get(activeTaskId)}
          columns={columns}
          members={members}
          currentUser={currentUser}
          onClose={() => setActiveTaskId(null)}
          onTaskUpdated={() => fetchBoard({ silent: true })}
          onTaskDeleted={() => {
            setActiveTaskId(null);
            fetchBoard({ silent: true });
          }}
        />
      )}

      {/* Members Modal */}
      <MembersModal
        open={membersOpen}
        boardId={boardId}
        members={members}
        isOwner={isOwner}
        onClose={() => setMembersOpen(false)}
        onMembersChanged={() => fetchBoard({ silent: true })}
      />

      {/* Edit Board Modal */}
      {editBoardOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !savingBoard && setEditBoardOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="animate-panel-in w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Edit Board
            </h2>
            <form onSubmit={handleSaveBoardDetails} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Board Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={editBoardName}
                  onChange={(e) => setEditBoardName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editBoardDesc}
                  onChange={(e) => setEditBoardDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingBoard}
                  onClick={() => setEditBoardOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBoard}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingBoard ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Board Confirmation */}
      <ConfirmModal
        open={deleteBoardOpen}
        title="Delete board?"
        message={`Deleting "${board?.name}" removes all columns, tasks, and comments permanently.`}
        confirmLabel="Delete Board"
        destructive
        loading={deletingBoard}
        onConfirm={handleDeleteBoard}
        onCancel={() => !deletingBoard && setDeleteBoardOpen(false)}
      />

      {/* Delete Column Confirmation */}
      <ConfirmModal
        open={Boolean(deleteColumnTarget)}
        title="Delete column?"
        message={
          deleteColumnTarget
            ? `Delete column "${deleteColumnTarget.name}"? All tasks, comments, and activity records inside it will be permanently deleted. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Column"
        destructive
        loading={deletingColumn}
        error={deleteColumnError}
        onConfirm={handleConfirmDeleteColumn}
        onCancel={() => !deletingColumn && setDeleteColumnTarget(null)}
      />
    </div>
  );
}
