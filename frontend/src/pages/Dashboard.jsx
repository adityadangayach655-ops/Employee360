import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Plus,
  TriangleAlert,
  Users,
} from "lucide-react";

const emptyData = {
  employees: 0,
  totalLeaves: 0,
  pendingLeaves: 0,
  totalTasks: 0,
  pendingTasks: 0,
  completedTasks: 0,
  overdueTasks: 0,
};

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function formatDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function StatusBadge({ status }) {
  const style =
    status === "Completed" || status === "Approved"
      ? "bg-emerald-50 text-emerald-700"
      : status === "Rejected"
        ? "bg-rose-50 text-rose-700"
        : "bg-amber-50 text-amber-700";
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${style}`}>
      {status || "Pending"}
    </span>
  );
}

function MetricCard({ title, value, helper, Icon, color, onClick }) {
  return (
    <button
      onClick={onClick}
      className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          <p className="mt-1 text-sm text-slate-500">{helper}</p>
        </div>
        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={22} />
        </div>
      </div>
    </button>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const canManageTasks = ["Admin", "Manager"].includes(user?.role);
  const canManageLeaves = ["Admin", "HR"].includes(user?.role);
  const canManageEmployees = ["Admin", "HR"].includes(user?.role);
  const [data, setData] = useState(emptyData);
  const [recentTasks, setRecentTasks] = useState([]);
  const [recentLeaves, setRecentLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const loadDashboard = async () => {
      try {
        const response = await api.get("/dashboard");
        if (!isMounted) return;
        setData({ ...emptyData, ...response.data });
        setRecentTasks(response.data.recentTasks || []);
        setRecentLeaves(response.data.recentLeaves || []);
        setError("");
      } catch (err) {
        if (isMounted)
          setError(
            err.response?.data?.message ||
              "Unable to load the latest dashboard data.",
          );
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    const timerId = window.setTimeout(() => {
      void loadDashboard();
    }, 0);
    const intervalId = window.setInterval(() => {
      void loadDashboard();
    }, 30000);
    return () => {
      isMounted = false;
      window.clearTimeout(timerId);
      window.clearInterval(intervalId);
    };
  }, [refreshKey]);

  const completionRate = data.totalTasks
    ? Math.round((data.completedTasks / data.totalTasks) * 100)
    : 0;
  const taskChart = useMemo(
    () => [
      { name: "Completed", value: data.completedTasks },
      { name: "Pending", value: data.pendingTasks },
    ],
    [data.completedTasks, data.pendingTasks],
  );
  const leaveChart = useMemo(
    () => [
      {
        name: "Leave requests",
        Total: data.totalLeaves,
        Pending: data.pendingLeaves,
      },
    ],
    [data.pendingLeaves, data.totalLeaves],
  );
  const taskLabel = canManageTasks ? "Tasks" : "My tasks";
  const leaveLabel = canManageLeaves ? "Leave requests" : "My leave requests";

  if (loading)
    return (
      <div className="mx-auto max-w-7xl animate-pulse space-y-8">
        <div className="h-20 rounded-2xl bg-slate-200" />
        {[1, 2].map((item) => (
          <div key={item} className="space-y-4">
            <div className="h-8 w-48 rounded bg-slate-200" />
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-36 rounded-2xl bg-white" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );

  return (
    <div className="mx-auto max-w-7xl space-y-10 pb-10">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Dashboard overview
          </h1>
          <p className="mt-2 text-slate-500">
            A clear view of work progress and time-off activity.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canManageEmployees && (
            <button
              onClick={() => navigate("/employees")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Users size={18} />
              Employees
            </button>
          )}
          <button
            onClick={() => navigate("/tasks")}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {canManageTasks ? <Plus size={18} /> : <ClipboardList size={18} />}
            {canManageTasks ? "Assign task" : "My tasks"}
          </button>
          <button
            onClick={() => navigate("/leaves")}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            {canManageLeaves ? (
              <ClipboardCheck size={18} />
            ) : (
              <CalendarDays size={18} />
            )}
            {canManageLeaves ? "Review leaves" : "Apply for leave"}
          </button>
        </div>
      </section>
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </span>
          <button
            onClick={() => {
              setLoading(true);
              setRefreshKey((current) => current + 1);
            }}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      <section className="space-y-5">
        <div className="border-l-4 border-blue-600 pl-4">
          <p className="text-xs font-bold tracking-[0.18em] text-blue-600">
            WORK
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">
            Task overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Assignments, completion, and deadlines.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title={taskLabel}
            value={data.totalTasks}
            helper={canManageTasks ? "Tasks assigned" : "Tasks assigned to you"}
            Icon={ClipboardList}
            color="bg-blue-50 text-blue-600"
            onClick={() => navigate("/tasks")}
          />
          <MetricCard
            title="Completed"
            value={data.completedTasks}
            helper={`${completionRate}% completion rate`}
            Icon={CheckCircle2}
            color="bg-emerald-50 text-emerald-600"
            onClick={() => navigate("/tasks")}
          />
          <MetricCard
            title="Pending"
            value={data.pendingTasks}
            helper={
              data.pendingTasks ? "Still in progress" : "All work completed"
            }
            Icon={Clock3}
            color="bg-amber-50 text-amber-600"
            onClick={() => navigate("/tasks")}
          />
          <MetricCard
            title="Overdue"
            value={data.overdueTasks}
            helper={data.overdueTasks ? "Needs attention" : "Nothing overdue"}
            Icon={TriangleAlert}
            color="bg-rose-50 text-rose-600"
            onClick={() => navigate("/tasks")}
          />
        </div>
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-slate-900">Task completion</h3>
            <p className="mt-1 text-sm text-slate-500">
              Completed tasks compared with pending tasks.
            </p>
            {data.totalTasks === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                No tasks yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                <PieChart>
                  <Pie
                    data={taskChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={64}
                    outerRadius={92}
                    paddingAngle={3}
                  >
                    <Cell fill="#22c55e" />
                    <Cell fill="#f59e0b" />
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" />
                  <text
                    x="50%"
                    y="45%"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="24"
                    fontWeight="700"
                  >
                    {completionRate}%
                  </text>
                  <text
                    x="50%"
                    y="54%"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="12"
                  >
                    complete
                  </text>
                </PieChart>
              </ResponsiveContainer>
            )}
          </section>
          <RecentTasks
            tasks={recentTasks}
            label={taskLabel}
            showEmployee={canManageTasks}
          />
        </div>
      </section>

      <section className="space-y-5">
        <div className="border-l-4 border-emerald-600 pl-4">
          <p className="text-xs font-bold tracking-[0.18em] text-emerald-600">
            TIME OFF
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">
            Leave overview
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Requests, approvals, and items waiting for review.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <MetricCard
            title={leaveLabel}
            value={data.totalLeaves}
            helper={
              canManageLeaves ? "Leave requests received" : "Requests submitted"
            }
            Icon={CalendarDays}
            color="bg-sky-50 text-sky-600"
            onClick={() => navigate("/leaves")}
          />
          <MetricCard
            title="Pending leaves"
            value={data.pendingLeaves}
            helper={
              data.pendingLeaves
                ? "Waiting for a decision"
                : "No requests awaiting review"
            }
            Icon={AlertCircle}
            color="bg-orange-50 text-orange-600"
            onClick={() => navigate("/leaves")}
          />
        </div>
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-slate-900">Leave request status</h3>
            <p className="mt-1 text-sm text-slate-500">
              Total requests compared with those still pending.
            </p>
            {data.totalLeaves === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                No leave requests yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={leaveChart}>
                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Total" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Pending" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </section>
          <RecentLeaves
            leaves={recentLeaves}
            label={leaveLabel}
            showEmployee={canManageLeaves}
          />
        </div>
      </section>
    </div>
  );
}

function RecentTasks({ tasks, label, showEmployee }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="font-bold text-slate-900">
          Recent {label.toLowerCase()}
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[580px] w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
            <tr>
              {showEmployee && <th className="px-5 py-3">Employee</th>}
              <th className="px-5 py-3">Task</th>
              <th className="px-5 py-3">Due</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td
                  colSpan={showEmployee ? 4 : 3}
                  className="px-5 py-10 text-center text-slate-500"
                >
                  No tasks found.
                </td>
              </tr>
            ) : (
              tasks.map((task) => (
                <tr key={task._id} className="border-t border-slate-100">
                  {showEmployee && (
                    <td className="px-5 py-4 font-medium text-slate-800">
                      {task.employee?.name || task.group?.name || "Group"}
                    </td>
                  )}
                  <td className="px-5 py-4 text-slate-700">{task.title}</td>
                  <td className="px-5 py-4 text-slate-500">
                    {formatDate(task.dueDate)}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={task.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function RecentLeaves({ leaves, label, showEmployee }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="font-bold text-slate-900">
          Recent {label.toLowerCase()}
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[580px] w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
            <tr>
              {showEmployee && <th className="px-5 py-3">Employee</th>}
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3">Dates</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {leaves.length === 0 ? (
              <tr>
                <td
                  colSpan={showEmployee ? 4 : 3}
                  className="px-5 py-10 text-center text-slate-500"
                >
                  No leave requests found.
                </td>
              </tr>
            ) : (
              leaves.map((leave) => (
                <tr key={leave._id} className="border-t border-slate-100">
                  {showEmployee && (
                    <td className="px-5 py-4 font-medium text-slate-800">
                      {leave.employee}
                    </td>
                  )}
                  <td className="px-5 py-4 text-slate-700">
                    {leave.leaveType || "-"}
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {leave.startDate && leave.endDate
                      ? `${formatDate(leave.startDate)} - ${formatDate(leave.endDate)}`
                      : "-"}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={leave.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default Dashboard;
