import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock3,
  UsersRound,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function formatDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "No deadline";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function GroupTask() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const user = getStoredUser();
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const loadGroup = useCallback(async () => {
    try {
      const response = await api.get(`/groups/${groupId}`);
      setGroup(response.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load the group task.");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadGroup();
    }, 0);
    const intervalId = window.setInterval(() => {
      void loadGroup();
    }, 10000);
    return () => {
      window.clearTimeout(timerId);
      window.clearInterval(intervalId);
    };
  }, [loadGroup]);

  const task = group?.task;
  const myProgress = task?.memberProgress?.find(
    (member) => String(member.user?._id || member.user) === String(user?.id),
  );
  const completedCount =
    task?.memberProgress?.filter((member) => member.status === "Completed")
      .length || 0;
  const totalCount = task?.memberProgress?.length || 0;
  const percent = totalCount
    ? Math.round((completedCount / totalCount) * 100)
    : 0;

  const updateProgress = async (status) => {
    if (!task) return;
    try {
      setWorking(true);
      const response = await api.patch(`/tasks/${task._id}/progress`, {
        status,
      });
      setGroup((current) => ({ ...current, task: response.data }));
      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update your progress.",
      );
    } finally {
      setWorking(false);
    }
  };

  const teamProgress = useMemo(
    () => task?.memberProgress || [],
    [task?.memberProgress],
  );

  if (loading)
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        Loading group task...
      </div>
    );

  if (!group || !task)
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <button
          onClick={() => navigate("/groups")}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={17} />
          Back to groups
        </button>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-amber-800">
          {error || "This group does not have a task yet."}
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <button
        onClick={() => navigate("/groups")}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft size={17} />
        Back to groups
      </button>
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-violet-600">
              GROUP TASK
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              {task.title}
            </h1>
            <p className="mt-2 max-w-2xl whitespace-pre-wrap text-slate-600">
              {task.description}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-violet-50 px-3 py-1 font-semibold text-violet-700">
                <UsersRound className="mr-1 inline" size={15} />
                {group.name}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
                {task.priority} priority
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">
                Due: {formatDate(task.dueDate)}
              </span>
            </div>
          </div>
          <span
            className={`inline-flex w-fit items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold ${task.status === "Completed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
          >
            {task.status === "Completed" ? (
              <CheckCircle2 size={17} />
            ) : (
              <Clock3 size={17} />
            )}
            {task.status}
          </span>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Team completion
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              The task completes automatically when every group member has
              finished their work.
            </p>
          </div>
          <p className="text-xl font-bold text-slate-900">
            {completedCount} / {totalCount}
          </p>
        </div>
        <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2 text-right text-sm font-semibold text-slate-600">
          {percent}% complete
        </p>
      </section>

      {myProgress && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-slate-900">Your work</p>
              <p className="mt-1 text-sm text-slate-600">
                Your completion contributes to the group task's final status.
              </p>
            </div>
            {myProgress.status === "Completed" ? (
              <button
                disabled={working}
                onClick={() => updateProgress("Pending")}
                className="rounded-xl border border-amber-200 bg-white px-4 py-2.5 font-semibold text-amber-700 transition hover:bg-amber-50 disabled:opacity-60"
              >
                Mark as pending
              </button>
            ) : (
              <button
                disabled={working}
                onClick={() => updateProgress("Completed")}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white transition hover:bg-emerald-700 disabled:bg-emerald-400"
              >
                <CheckCircle2 size={18} />
                {working ? "Saving..." : "Mark my work complete"}
              </button>
            )}
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-bold text-slate-900">Member progress</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {teamProgress.map((member) => (
            <div
              key={member.user?._id || member.user}
              className="flex items-center justify-between gap-4 px-6 py-4"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 font-bold text-white">
                  {member.employee?.name?.charAt(0)?.toUpperCase() || "U"}
                </span>
                <div>
                  <p className="font-semibold text-slate-800">
                    {member.employee?.name || member.user?.name || "Employee"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {member.employee?.department || "Department not set"}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold ${member.status === "Completed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
              >
                {member.status === "Completed" ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <Circle size={15} />
                )}
                {member.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default GroupTask;
