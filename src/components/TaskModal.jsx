import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { PRIORITY_CONFIG, formatTimestamp, isTaskOverdue } from "../lib/utils";
import Avatar from "./Avatar";
import ConfirmModal from "./ConfirmModal";
import { assets } from "../assets/assets";
export default function TaskModal({
  taskId,
  taskNumber,
  columns,
  members,
  currentUser,
  onClose,
  onTaskUpdated,
  onTaskDeleted,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");

  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [activeTab, setActiveTab] = useState("comments");

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedColumnId, setSelectedColumnId] = useState("");
  const loadTask = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.tasks.get(taskId);
      setTask(data.task);
      setSelectedColumnId(String(data.task.columnId));
      setComments(data.comments || []);
      setActivity(data.activity || []);
      setTitle(data.task.title);
      setDescription(data.task.description || "");
      setPriority(data.task.priority || "Medium");
      setDueDate(data.task.dueDate || "");
      setAssigneeId(data.task.assigneeId ? String(data.task.assigneeId) : "");
    } catch (err) {
      setError(err.message || "Failed to load task details.");
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    api.tasks
      .get(taskId)
      .then((data) => {
        if (cancelled) return;
        setTask(data.task);
        setSelectedColumnId(String(data.task.columnId));
        setComments(data.comments || []);
        setActivity(data.activity || []);
        setTitle(data.task.title);
        setDescription(data.task.description || "");
        setPriority(data.task.priority || "Medium");
        setDueDate(data.task.dueDate || "");
        setAssigneeId(data.task.assigneeId ? String(data.task.assigneeId) : "");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Failed to load task details.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape" && !confirmDeleteOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDeleteOpen, onClose]);

  async function handleSaveDetails(e) {
    e.preventDefault();

    if (!title.trim()) {
      setError("Task title cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");
    setSaveNotice("");

    try {
      // First, save the task's editable details.
      await api.tasks.update(taskId, {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate: dueDate || null,
        assigneeId: assigneeId ? Number(assigneeId) : null,
      });

      // Move the task only if the selected column has changed.
      const targetColumnId = Number(selectedColumnId);

      if (targetColumnId !== task.columnId) {
        const targetColumn = columns.find(
          (column) => column.id === targetColumnId,
        );

        if (!targetColumn) {
          throw new Error("Selected column could not be found.");
        }

        await api.tasks.move(taskId, targetColumnId, targetColumn.tasks.length);
      }

      // Refresh board data and close after successful saving.
      onTaskUpdated();
      onClose();
    } catch (err) {
      setError(err.message || "Unable to save task changes.");

      // Refresh persisted task details if an earlier request succeeded.
      try {
        await loadTask();
      } catch {
        // Keep the original save error visible.
      }

      onTaskUpdated();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    const content = commentText.trim();
    if (!content) return;

    setPostingComment(true);
    setError("");
    try {
      await api.comments.create(taskId, content);
      setCommentText("");
      await loadTask();
      onTaskUpdated();
    } catch (err) {
      setError(err.message || "Unable to post comment.");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleDeleteComment(commentId) {
    try {
      await api.comments.remove(commentId);
      await loadTask();
      onTaskUpdated();
    } catch (err) {
      setError(err.message || "Unable to delete comment.");
    }
  }

  async function handleDeleteTask() {
    setDeleting(true);
    try {
      await api.tasks.remove(taskId);
      setConfirmDeleteOpen(false);
      onTaskDeleted();
    } catch (err) {
      setError(err.message || "Unable to delete task.");
      setDeleting(false);
    }
  }

  const lastColumnId =
    columns.length > 0 ? columns[columns.length - 1].id : null;
  const isOverdue = task
    ? isTaskOverdue(
        { ...task, dueDate: dueDate || null },
        task.columnId === lastColumnId,
      )
    : false;

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-6"
      onClick={() => !saving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="animate-panel-in flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Task #{taskNumber ?? taskId}
            </span>
            {task && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${(PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.Medium).badgeClass}`}
              >
                {priority}
              </span>
            )}
            {isOverdue && (
              <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                Overdue
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition-all duration-150 hover:rotate-90 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <assets.PlusIcon className="h-4 w-4 rotate-45" />
          </button>
        </div>

        <div className="board-scroll flex-1 overflow-y-auto px-6 py-5">
          {loading && !task ? (
            <div className="space-y-4 py-8">
              <div className="h-8 w-2/3 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-24 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : (
            <div className="space-y-6">
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                  {error}
                </div>
              )}

              {task && (
                <form onSubmit={handleSaveDetails} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Title
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add detailed context, acceptance criteria, or notes..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Column
                      </label>
                      <select
                        value={selectedColumnId}
                        onChange={(e) => setSelectedColumnId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        {columns.map((col) => (
                          <option key={col.id} value={col.id}>
                            {col.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Priority
                      </label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Due Date
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Assignee
                      </label>
                      <select
                        value={assigneeId}
                        onChange={(e) => setAssigneeId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        <option value="">Unassigned</option>
                        {members.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Created by{" "}
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {task.creatorName}
                      </span>{" "}
                      • {formatTimestamp(task.createdAt)}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {saveNotice && (
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {saveNotice}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={saving || deleting}
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
                      >
                        Delete Task
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-500/25 active:scale-[0.98] disabled:opacity-60"
                      >
                        {saving ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Comments & Activity Tabs */}
              <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <div className="mb-4 flex items-center gap-4 border-b border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setActiveTab("comments")}
                    className={`border-b-2 pb-2.5 text-sm font-semibold transition ${
                      activeTab === "comments"
                        ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                        : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    Comments ({comments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("activity")}
                    className={`border-b-2 pb-2.5 text-sm font-semibold transition ${
                      activeTab === "activity"
                        ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                        : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    Activity Log ({activity.length})
                  </button>
                </div>

                {activeTab === "comments" ? (
                  <div className="space-y-4">
                    <form onSubmit={handleAddComment} className="flex gap-2.5">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Write a comment..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={postingComment || !commentText.trim()}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                      >
                        {postingComment ? "Posting..." : "Comment"}
                      </button>
                    </form>

                    {comments.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        No comments yet. Start the discussion above.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {comments.map((comment) => {
                          const canDelete =
                            currentUser && comment.userId === currentUser.id;
                          return (
                            <li
                              key={comment.id}
                              className="animate-fade-up flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors duration-150 hover:border-slate-200 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800/70"
                            >
                              <Avatar name={comment.userName} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                                      {comment.userName}
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                      {formatTimestamp(comment.createdAt)}
                                    </span>
                                  </div>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteComment(comment.id)
                                      }
                                      className="text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                                <p className="mt-1 text-sm whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                                  {comment.content}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activity.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        No activity recorded yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {activity.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                          >
                            <span className="text-slate-700 dark:text-slate-300">
                              <strong className="font-semibold text-slate-900 dark:text-white">
                                {item.userName || "System"}
                              </strong>{" "}
                              {item.action}
                            </span>
                            <span className="shrink-0 text-[11px] text-slate-400">
                              {formatTimestamp(item.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete task?"
        message={`Are you sure you want to delete "${title}"? Its comments and activity log will also be removed.`}
        confirmLabel="Delete Task"
        destructive
        loading={deleting}
        onConfirm={handleDeleteTask}
        onCancel={() => !deleting && setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
