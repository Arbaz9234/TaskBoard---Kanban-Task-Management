import { useEffect, useState } from "react";
import { api } from "../lib/api";
import Avatar from "./Avatar";
import ConfirmModal from "./ConfirmModal";
import { assets } from "../assets/assets";
export default function MembersModal({
  open,
  boardId,
  members,
  isOwner,
  onClose,
  onMembersChanged,
}) {
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape" && !removeTarget) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, removeTarget, onClose]);

  if (!open) return null;

  async function handleAddMember(e) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setAdding(true);
    setError("");
    try {
      await api.members.add(boardId, trimmed);
      setEmail("");
      await onMembersChanged();
    } catch (err) {
      setError(err.message || "Could not add member.");
    } finally {
      setAdding(false);
    }
  }

  async function handleConfirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    setError("");
    try {
      await api.members.remove(boardId, removeTarget.userId);
      setRemoveTarget(null);
      await onMembersChanged();
    } catch (err) {
      setError(err.message || "Could not remove member.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="animate-panel-in w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Board Members
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {members.length} {members.length === 1 ? "person" : "people"} with
              access to this board
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close members dialog"
            className="rounded-lg p-1.5 text-slate-500 transition-all duration-150 hover:rotate-90 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <assets.PlusIcon className="h-4 w-4 rotate-45" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="ml-4 shrink-0 font-medium underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {isOwner ? (
          <form onSubmit={handleAddMember} className="mt-4 flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Invite registered user by email..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              required
            />
            <button
              type="submit"
              disabled={adding || !email.trim()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-500/25 active:scale-[0.98] disabled:opacity-60"
            >
              {adding ? "Adding..." : "Add Member"}
            </button>
          </form>
        ) : (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            Only the board owner can invite or remove members.
          </p>
        )}

        <ul className="board-scroll mt-5 max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {members.map((member) => (
            <li
              key={member.userId}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 transition-all duration-150 hover:border-slate-200 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800/70"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={member.name} size="md" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {member.name}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {member.email}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                    member.role === "owner"
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                  }`}
                >
                  {member.role}
                </span>

                {isOwner && member.role !== "owner" && (
                  <button
                    type="button"
                    onClick={() => setRemoveTarget(member)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <ConfirmModal
        open={Boolean(removeTarget)}
        title="Remove member?"
        message={
          removeTarget
            ? `Remove ${removeTarget.name} (${removeTarget.email}) from this board? Any tasks assigned to them will be unassigned.`
            : ""
        }
        confirmLabel="Remove Member"
        destructive
        loading={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => !removing && setRemoveTarget(null)}
      />
    </div>
  );
}
