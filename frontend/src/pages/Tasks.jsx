import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock3,
  Edit3,
  Plus,
  Search,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";

const emptyForm = {
  assignmentType: "Individual",
  employee: "",
  group: "",
  title: "",
  description: "",
  priority: "Medium",
  dueDate: "",
};

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

const getErrorMessage = (err) =>
  err.response?.data?.message || "Something went wrong. Please try again.";

const getDateInputValue = (value) =>
  value && !Number.isNaN(new Date(value).getTime())
    ? new Date(value).toISOString().slice(0, 10)
    : "";

const formatDueDate = (value) =>
  !value || Number.isNaN(new Date(value).getTime())
    ? "No deadline"
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));

const isOverdue = (task) => {
  if (task.status !== "Pending" || !task.dueDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(task.dueDate) < today;
};

function StatusBadge({ status }) {
  const completed = status === "Completed";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${completed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{completed ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}{status}</span>;
}

function Tasks() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const canManageTasks = ["Admin", "Manager"].includes(user?.role);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [openStatusId, setOpenStatusId] = useState("");

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      try {
        const requests = [api.get("/tasks")];
        if (canManageTasks) {
          requests.push(api.get("/employees?limit=100"));
          requests.push(api.get("/groups"));
        }
        const [taskResponse, employeeResponse, groupResponse] = await Promise.all(requests);
        if (!isMounted) return;
        setTasks(taskResponse.data || []);
        setEmployees(employeeResponse?.data?.employees || []);
        setGroups(groupResponse?.data || []);
        setPageError("");
      } catch (err) {
        if (isMounted) setPageError(getErrorMessage(err));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    const timerId = window.setTimeout(() => { void loadData(); }, 0);
    return () => {
      isMounted = false;
      window.clearTimeout(timerId);
    };
  }, [canManageTasks]);

  const assignableGroups = useMemo(() => groups.filter((group) =>
    (!group.task || group._id === form.group) &&
    group.members.length > 0 &&
    group.members.every((member) => member.status === "Accepted"),
  ), [form.group, groups]);

  const closeModal = () => {
    setShowModal(false);
    setEditId(null);
    setForm(emptyForm);
    setFormError("");
  };

  const openAssignModal = () => {
    setEditId(null);
    setForm(emptyForm);
    setFormError("");
    setShowModal(true);
  };

  const openEditModal = (task) => {
    setEditId(task._id);
    setForm({
      assignmentType: task.assignmentType || (task.group ? "Group" : "Individual"),
      employee: task.employee?._id || "",
      group: task.group?._id || "",
      title: task.title || "",
      description: task.description || "",
      priority: task.priority || "Medium",
      dueDate: getDateInputValue(task.dueDate),
    });
    setFormError("");
    setShowModal(true);
  };

  const validateForm = () => {
    if (!form.title.trim() || !form.description.trim()) {
      setFormError("Task title and description are required.");
      return false;
    }
    if (form.assignmentType === "Individual" && !form.employee) {
      setFormError("Select an employee for this task.");
      return false;
    }
    if (form.assignmentType === "Group" && groups.length === 0) {
      setFormError("Create a task group before assigning group work.");
      return false;
    }
    if (form.assignmentType === "Group" && !form.group) {
      setFormError("Choose a group whose members have all accepted the invitation.");
      return false;
    }
    return true;
  };

  const saveTask = async (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    const payload = {
      assignmentType: form.assignmentType,
      employee: form.assignmentType === "Individual" ? form.employee : null,
      group: form.assignmentType === "Group" ? form.group : null,
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      dueDate: form.dueDate || null,
    };

    try {
      const response = editId
        ? await api.put(`/tasks/${editId}`, payload)
        : await api.post("/tasks", payload);
      setTasks((current) => editId
        ? current.map((task) => task._id === editId ? response.data : task)
        : [response.data, ...current]);
      closeModal();
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const updateIndividualStatus = async (taskId, status) => {
    setOpenStatusId("");
    try {
      const response = await api.patch(`/tasks/${taskId}/status`, { status });
      setTasks((current) => current.map((task) => task._id === taskId ? response.data : task));
    } catch (err) {
      setPageError(getErrorMessage(err));
    }
  };

  const deleteTask = async (taskId) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      setTasks((current) => current.filter((task) => task._id !== taskId));
    } catch (err) {
      setPageError(getErrorMessage(err));
    }
  };

  const filteredTasks = useMemo(() => {
    const value = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const assignee = task.assignmentType === "Group" ? task.group?.name : task.employee?.name;
      return (
        [task.title, task.description, assignee].some((field) => String(field || "").toLowerCase().includes(value)) &&
        (statusFilter === "All" || task.status === statusFilter) &&
        (priorityFilter === "All" || task.priority === priorityFilter)
      );
    });
  }, [priorityFilter, search, statusFilter, tasks]);

  const completed = tasks.filter((task) => task.status === "Completed").length;
  const pending = tasks.filter((task) => task.status === "Pending").length;
  const overdue = tasks.filter(isOverdue).length;

  const priorityStyle = (priority) => priority === "High"
    ? "border-red-200 bg-red-50 text-red-700"
    : priority === "Medium"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 pb-8">
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between lg:p-8">
        <div><p className="mb-2 text-xs font-bold tracking-[0.18em] text-blue-600">WORK MANAGEMENT</p><h1 className="text-3xl font-bold tracking-tight text-slate-900">{canManageTasks ? "Tasks" : "My tasks"}</h1><p className="mt-2 text-slate-500">{canManageTasks ? "Assign work, manage groups, and keep priorities clear." : "View your assigned work and keep progress up to date."}</p></div>
        {canManageTasks && <div className="flex flex-wrap gap-3"><button onClick={() => navigate("/groups")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 font-semibold text-violet-700 transition hover:bg-violet-100"><UsersRound size={18} />Create task group</button><button onClick={openAssignModal} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={18} />Assign task</button></div>}
      </section>

      {pageError && <div role="alert" className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><AlertCircle size={18} />{pageError}</div>}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{ label: "Total tasks", value: tasks.length, helper: "Tasks currently assigned", Icon: ClipboardList, color: "bg-blue-50 text-blue-600" }, { label: "Completed", value: completed, helper: "Work marked complete", Icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600" }, { label: "Pending", value: pending, helper: "Items still in progress", Icon: Clock3, color: "bg-amber-50 text-amber-600" }, { label: "Overdue", value: overdue, helper: overdue ? "Needs immediate attention" : "No overdue tasks", Icon: AlertCircle, color: "bg-rose-50 text-rose-600" }].map(({ label, value, helper, Icon, color }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold text-slate-900">{value}</p><p className="mt-1 text-sm text-slate-500">{helper}</p></div><div className={`rounded-xl p-3 ${color}`}><Icon size={22} /></div></div></div>)}</section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row"><label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4"><Search size={19} className="text-slate-400" /><input className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-slate-400" placeholder="Search by task, description, or employee..." value={search} onChange={(event) => setSearch(event.target.value)} /></label><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-medium text-slate-700"><option value="All">All statuses</option><option value="Pending">Pending</option><option value="Completed">Completed</option></select><select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-medium text-slate-700"><option value="All">All priorities</option><option value="Low">Low priority</option><option value="Medium">Medium priority</option><option value="High">High priority</option></select></section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="min-w-[900px] w-full text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-bold uppercase tracking-wider text-slate-500"><tr>{canManageTasks && <th className="px-6 py-4">Assignee</th>}<th className="px-6 py-4">Task details</th><th className="px-6 py-4">Due date</th><th className="px-6 py-4">Priority</th><th className="px-6 py-4">Status</th><th className="px-6 py-4 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{loading ? <tr><td colSpan={canManageTasks ? 6 : 5} className="px-6 py-14 text-center text-slate-500">Loading tasks...</td></tr> : filteredTasks.length === 0 ? <tr><td colSpan={canManageTasks ? 6 : 5} className="px-6 py-14 text-center text-slate-500">No tasks match these filters.</td></tr> : filteredTasks.map((task) => {
        const assignedToCurrentUser = task.assignmentType !== "Group" && String(task.employee?.user || "") === String(user?.id || "");
        return <tr key={task._id} className="transition hover:bg-slate-50/80">{canManageTasks && <td className="px-6 py-4"><div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-full font-bold text-white ${task.assignmentType === "Group" ? "bg-violet-600" : "bg-slate-900"}`}>{task.assignmentType === "Group" ? "G" : task.employee?.name?.charAt(0)?.toUpperCase() || "E"}</span><div><p className="font-semibold text-slate-800">{task.assignmentType === "Group" ? task.group?.name || "Group" : task.employee?.name || "Employee"}</p>{task.assignmentType === "Group" && <p className="text-xs text-violet-600">Group task</p>}</div></div></td>}<td className="max-w-md px-6 py-4"><p className="font-semibold text-slate-800">{task.title}</p><p className="mt-1 truncate text-slate-500" title={task.description}>{task.description}</p></td><td className={`px-6 py-4 text-sm font-medium ${isOverdue(task) ? "text-rose-600" : "text-slate-600"}`}>{formatDueDate(task.dueDate)}</td><td className="px-6 py-4"><span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${priorityStyle(task.priority)}`}>{task.priority}</span></td><td className="px-6 py-4">{task.assignmentType === "Group" ? <div className="flex flex-wrap items-center gap-2"><StatusBadge status={task.status} /><button onClick={() => navigate(`/groups/${task.group?._id}`)} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100">Open group task</button></div> : assignedToCurrentUser ? <div className="relative inline-block"><button type="button" onClick={() => setOpenStatusId((currentId) => currentId === task._id ? "" : task._id)} className="inline-flex items-center gap-1 rounded-full outline-none transition focus:ring-4 focus:ring-blue-100" aria-haspopup="menu" aria-expanded={openStatusId === task._id}><StatusBadge status={task.status} /><ChevronDown size={15} className="text-slate-500" /></button>{openStatusId === task._id && <div className="absolute left-0 top-full z-20 mt-2 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl"><button type="button" onClick={() => updateIndividualStatus(task._id, "Pending")} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-amber-700 hover:bg-amber-50"><Clock3 size={16} />Pending</button><button type="button" onClick={() => updateIndividualStatus(task._id, "Completed")} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-emerald-700 hover:bg-emerald-50"><CheckCircle2 size={16} />Completed</button></div>}</div> : <StatusBadge status={task.status} />}</td><td className="px-6 py-4"><div className="flex justify-end gap-2">{canManageTasks ? <><button onClick={() => openEditModal(task)} className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-700 hover:bg-amber-100" title="Edit task"><Edit3 size={16} /></button><button onClick={() => deleteTask(task._id)} className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100" title="Delete task"><Trash2 size={16} /></button></> : <span className="text-xs font-medium text-slate-500">{assignedToCurrentUser ? "Update status" : "View only"}</span>}</div></td></tr>;
      })}</tbody></table></div></section>

      {showModal && canManageTasks && (
        <button
          type="button"
          onClick={closeModal}
          className="fixed left-5 top-24 z-[60] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-lg transition hover:bg-slate-50"
        >
          <ArrowLeft size={16} />
          Back to tasks
        </button>
      )}

      {showModal && canManageTasks && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4" onMouseDown={closeModal}><form onSubmit={saveTask} onMouseDown={(event) => event.stopPropagation()} className="mx-auto my-4 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true"><div className="mb-6 flex items-start justify-between gap-4"><div><p className="text-xs font-bold tracking-[0.16em] text-blue-600">TASK DETAILS</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{editId ? "Edit task" : "Assign task"}</h2></div><button type="button" onClick={closeModal} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button></div>{formError && <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"><AlertCircle size={17} />{formError}</div>}<div className="space-y-4"><label className="block text-sm font-semibold text-slate-700">Assignment type<select value={form.assignmentType} onChange={(event) => { const assignmentType = event.target.value; setForm((current) => ({ ...current, assignmentType, employee: assignmentType === "Group" ? "" : current.employee, group: assignmentType === "Individual" ? "" : current.group })); setFormError(""); }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal"><option value="Individual">Single employee</option><option value="Group">Group</option></select></label>{form.assignmentType === "Individual" ? <label className="block text-sm font-semibold text-slate-700">Assign to<select value={form.employee} onChange={(event) => setForm((current) => ({ ...current, employee: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal"><option value="">Select an employee</option>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} - {employee.department}</option>)}</select></label> : <div className="space-y-3"><label className="block text-sm font-semibold text-slate-700">Assign to group<select value={form.group} disabled={assignableGroups.length === 0} onChange={(event) => setForm((current) => ({ ...current, group: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal disabled:cursor-not-allowed disabled:bg-slate-100"><option value="">{groups.length === 0 ? "No task groups available" : "Select a group"}</option>{assignableGroups.map((group) => <option key={group._id} value={group._id}>{group.name} ({group.members.length} accepted)</option>)}</select></label>{groups.length === 0 ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm text-rose-700"><p className="font-semibold">Create a task group first.</p><button type="button" onClick={() => { closeModal(); navigate("/groups"); }} className="mt-2 font-semibold underline underline-offset-2">Create task group</button></div> : assignableGroups.length === 0 ? <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">Every invited member must accept before this group can receive a task. Open the group to replace anyone who declines.</div> : <p className="text-xs text-slate-500">All members in the selected group have accepted. Each member must complete their own work before the group task completes.</p>}</div>}<label className="block text-sm font-semibold text-slate-700">Task title<input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Review the onboarding flow" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" /></label><label className="block text-sm font-semibold text-slate-700">Description<textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Add the key details and expected outcome." rows="4" className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 font-normal" /></label><label className="block text-sm font-semibold text-slate-700">Due date <span className="font-normal text-slate-400">(optional)</span><input type="date" value={form.dueDate} onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal" /></label><label className="block text-sm font-semibold text-slate-700">Priority<select value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal"><option value="Low">Low</option><option value="Medium">Medium</option><option value="High">High</option></select></label></div><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={closeModal} className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700">{editId ? "Save changes" : "Assign task"}</button></div></form></div>}
    </div>
  );
}

export default Tasks;

