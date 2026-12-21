import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { formatTimestamp } from "../lib/utils";
import ConfirmModal from "./ConfirmModal";
import { assets } from "../assets/assets";
export default function DashboardView({ onOpenBoard }) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create / Edit board modal state
  const [boardModal, setBoardModal] = useState({
    open: false,
    mode: "create",
    board: null,
  });
  const [boardName, setBoardName] = useState("");
  const [boardDesc, setBoardDesc] = useState("");
  const [savingBoard, setSavingBoard] = useState(false);
  const [modalError, setModalError] = useState("");

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.boards.list();
      setBoards(data.boards || []);
    } catch (err) {
      setError(err.message || "Failed to load boards.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  function openCreateModal() {
    setBoardName("");
    setBoardDesc("");
    setModalError("");
    setBoardModal({ open: true, mode: "create", board: null });
  }

  function openEditModal(board, e) {
    e.stopPropagation();
    setBoardName(board.name);
    setBoardDesc(board.description || "");
    setModalError("");
    setBoardModal({ open: true, mode: "edit", board });
  }

  async function handleSaveBoard(e) {
    e.preventDefault();
    const name = boardName.trim();
    if (!name) {
      setModalError("Board name is required.");
      return;
    }

    setSavingBoard(true);
    setModalError("");
    try {
      if (boardModal.mode === "create") {
        const created = await api.boards.create({
          name,
          description: boardDesc.trim(),
        });
        setBoardModal({ open: false, mode: "create", board: null });
        if (created?.id) {
          onOpenBoard(created.id);
          return;
        }
      } else if (boardModal.board) {
        await api.boards.update(boardModal.board.id, {
          name,
          description: boardDesc.trim(),
        });
        setBoardModal({ open: false, mode: "create", board: null });
      }
      await loadBoards();
    } catch (err) {
      setModalError(err.message || "Could not save board.");
    } finally {
      setSavingBoard(false);
    }
  }

  async function handleDeleteBoard() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api.boards.remove(deleteTarget.id);
      setDeleteTarget(null);
      await loadBoards();
    } catch (err) {
      setDeleteError(err.message || "Failed to delete board.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Your Boards
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select a workspace to manage tasks or create a new Kanban board.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="group inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-500/25 active:scale-[0.98]"
        >
          <assets.PlusIcon className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
          Create Board
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadBoards}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : boards.length === 0 ? (
        <div className="animate-fade-up flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center transition-colors duration-200 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900/60 dark:hover:border-indigo-500/50">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-200 hover:scale-105 dark:bg-indigo-950/60 dark:text-indigo-400">
            <assets.TaskBoardIcon className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
            No boards yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Create your first board with default To Do, In Progress, and Done
            columns.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-500/25 active:scale-[0.98]"
          >
            Create your first board
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((board, index) => {
            const isOwner = board.role === "owner";
            const displayNumber = board.boardNumber ?? index + 1;
            return (
              <div
                key={board.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenBoard(board.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenBoard(board.id);
                  }
                }}
                className="group animate-fade-up relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/10 focus:outline-none focus:ring-2 focus:ring-indigo-500 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/60 dark:hover:shadow-black/40"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        Board #{displayNumber}
                      </span>
                      <h2 className="line-clamp-1 text-base font-bold text-slate-900 transition-colors duration-150 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                        {board.name}
                      </h2>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        isOwner
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {board.role}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-600 dark:text-slate-400">
                    {board.description || "No description provided."}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                      <assets.TaskIcon className="h-3.5 w-3.5 text-slate-400" />
                      {board.taskCount}{" "}
                      {board.taskCount === 1 ? "task" : "tasks"}
                    </span>
                    <span className="hidden sm:inline">
                      by {board.ownerName}
                    </span>
                  </div>

                  {isOwner ? (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Rename or edit board"
                        onClick={(e) => openEditModal(board, e)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        title="Delete board"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteError("");
                          setDeleteTarget(board);
                        }}
                        className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <span>{formatTimestamp(board.createdAt)}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {boardModal.open && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() =>
            !savingBoard &&
            setBoardModal({ open: false, mode: "create", board: null })
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            className="animate-panel-in w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {boardModal.mode === "create" ? "Create New Board" : "Edit Board"}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {boardModal.mode === "create"
                ? "Three default columns (To Do, In Progress, Done) will be created automatically."
                : "Update board title and description."}
            </p>

            {modalError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveBoard} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Board Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={boardName}
                  onChange={(e) => setBoardName(e.target.value)}
                  placeholder="e.g. Q1 Product Roadmap"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={boardDesc}
                  onChange={(e) => setBoardDesc(e.target.value)}
                  placeholder="What is this board tracking?"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingBoard}
                  onClick={() =>
                    setBoardModal({ open: false, mode: "create", board: null })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBoard}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingBoard
                    ? "Saving..."
                    : boardModal.mode === "create"
                      ? "Create Board"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete board?"
        message={
          deleteTarget
            ? `Deleting "${deleteTarget.name}" will permanently remove all of its columns, tasks, and comments. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Board"
        destructive
        loading={deleting}
        error={deleteError}
        onConfirm={handleDeleteBoard}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </main>
  );
}
