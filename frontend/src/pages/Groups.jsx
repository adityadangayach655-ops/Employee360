import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Plus, Search, Trash2, UserMinus, UserPlus, UsersRound, X } from "lucide-react";
import api from "../services/api";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function memberUserId(member) {
  return String(member.user?._id || member.user || "");
}

function Groups() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const canManageGroups = ["Admin", "Manager"].includes(user?.role);
  const [groups, setGroups] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
  const [memberSelections, setMemberSelections] = useState({});
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [workingId, setWorkingId] = useState("");

  const loadData = useCallback(async () => {
    try {
      const requests = [api.get("/groups")];
      if (canManageGroups) requests.push(api.get("/employees?limit=100"));
      const [groupsResponse, employeesResponse] = await Promise.all(requests);
      setGroups(groupsResponse.data || []);
      setEmployees(employeesResponse?.data?.employees || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load task groups.");
    } finally {
      setLoading(false);
    }
  }, [canManageGroups]);

  useEffect(() => {
    const timerId = window.setTimeout(() => { void loadData(); }, 0);
    return () => window.clearTimeout(timerId);
  }, [loadData]);

  const filteredEmployees = useMemo(() => {
    const value = employeeSearch.trim().toLowerCase();
    if (!value) return employees;
    return employees.filter((employee) => [employee.name, employee.email, employee.department, employee.accessRole].some((field) => String(field || "").toLowerCase().includes(value)));
  }, [employeeSearch, employees]);

  const openModal = () => {
    setName("");
    setEmployeeSearch("");
    setSelectedEmployeeIds([]);
    setFormError("");
    setShowModal(true);
  };

  const toggleEmployee = (employeeId) => {
    setSelectedEmployeeIds((current) => current.includes(employeeId)
      ? current.filter((id) => id !== employeeId)
      : [...current, employeeId]);
  };

  const createGroup = async (event) => {
    event.preventDefault();
    if (!name.trim() || selectedEmployeeIds.length === 0) {
      setFormError("Enter a group name and select at least one registered employee.");
      return;
    }
    try {
      setWorkingId("new");
      const response = await api.post("/groups", { name: name.trim(), employeeIds: selectedEmployeeIds });
      setGroups((current) => [response.data, ...current]);
      setShowModal(false);
    } catch (err) {
      setFormError(err.response?.data?.message || "Unable to create the group.");
    } finally {
      setWorkingId("");
    }
  };

  const respondToInvite = async (groupId, response) => {
    try {
      setWorkingId(groupId);
      const result = await api.patch(`/groups/${groupId}/respond`, { response });
      setGroups((current) => current.map((group) => group._id === groupId ? result.data : group));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update the invitation.");
    } finally {
      setWorkingId("");
    }
  };

  const updateMember = async (groupId, action, employeeId) => {
    if (!employeeId) return;
    if (action === "remove" && !window.confirm("Remove this employee from the task group?")) return;
    try {
      setWorkingId(`${groupId}-${employeeId}`);
      const response = await api.patch(`/groups/${groupId}/members`, { action, employeeId });
      setGroups((current) => current.map((group) => group._id === groupId ? response.data : group));
      setMemberSelections((current) => ({ ...current, [groupId]: "" }));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update group members.");
    } finally {
      setWorkingId("");
    }
  };

  const deleteGroup = async (groupId) => {
    if (!window.confirm("Delete this task group?")) return;
    try {
      setWorkingId(groupId);
      await api.delete(`/groups/${groupId}`);
      setGroups((current) => current.filter((group) => group._id !== groupId));
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete the group.");
    } finally {
      setWorkingId("");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      <button
        type="button"
        onClick={() => navigate("/tasks")}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft size={17} />
        Back to tasks
      </button>
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between lg:p-8"><div><p className="text-xs font-bold tracking-[0.18em] text-violet-600">TASK GROUPS</p><h1 className="mt-2 text-3xl font-bold text-slate-900">{canManageGroups ? "Create and manage task groups" : "My task groups"}</h1><p className="mt-2 text-slate-500">Every invited member must accept before a group can receive a task.</p></div>{canManageGroups && <button onClick={openModal} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-violet-700"><Plus size={18} />Create task group</button>}</section>
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">Loading task groups...</div> : groups.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center"><UsersRound className="mx-auto text-slate-300" size={38} /><p className="mt-3 font-semibold text-slate-700">No task groups yet</p><p className="mt-1 text-sm text-slate-500">{canManageGroups ? "Create a group here, invite registered employees, then assign work from the Tasks page." : "You will see task groups here when you are invited."}</p></div> : <div className="grid gap-5 lg:grid-cols-2">{groups.map((group) => {
        const currentMembership = group.members.find((member) => memberUserId(member) === String(user?.id));
        const isCreator = String(group.createdBy?._id || group.createdBy) === String(user?.id);
        const canEditMembers = !group.task && (user?.role === "Admin" || isCreator);
        const acceptedCount = group.members.filter((member) => member.status === "Accepted").length;
        const allAccepted = acceptedCount === group.members.length && group.members.length > 0;
        const availableEmployees = employees.filter((employee) => employee.user && !group.members.some((member) => String(member.employee?._id || member.employee) === String(employee._id)));
        return <section key={group._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><UsersRound size={22} /></span><div><h2 className="font-bold text-slate-900">{group.name}</h2><p className="mt-1 text-sm text-slate-500">{group.task ? `Assigned task: ${group.task.title}` : allAccepted ? "All members accepted — ready to assign" : `${acceptedCount} of ${group.members.length} members accepted`}</p></div></div>{group.task ? <StatusBadge label={group.task.status} success={group.task.status === "Completed"} /> : <StatusBadge label={allAccepted ? "Ready" : "Awaiting acceptance"} success={allAccepted} />}</div><div className="mt-5 divide-y divide-slate-100 border-y border-slate-100">{group.members.map((member) => <div key={member.employee?._id || member.employee} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{member.employee?.name || "Employee"}</p><p className="text-xs text-slate-500">{member.employee?.department || "Department not set"}</p></div><div className="flex items-center gap-2"><StatusBadge label={member.status} success={member.status === "Accepted"} danger={member.status === "Declined"} />{canEditMembers && <button disabled={workingId === `${group._id}-${member.employee?._id || member.employee}`} onClick={() => updateMember(group._id, "remove", member.employee?._id || member.employee)} className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100" title="Remove member"><UserMinus size={15} /></button>}</div></div>)}</div>{canEditMembers && <div className="mt-4 flex gap-2"><select value={memberSelections[group._id] || ""} onChange={(event) => setMemberSelections((current) => ({ ...current, [group._id]: event.target.value }))} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="">Replace or add a member...</option>{availableEmployees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} · {employee.department}</option>)}</select><button disabled={!memberSelections[group._id] || workingId === group._id} onClick={() => updateMember(group._id, "add", memberSelections[group._id])} className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"><UserPlus size={16} />Invite</button></div>}{currentMembership?.status === "Pending" && <div className="mt-4 flex gap-2"><button disabled={workingId === group._id} onClick={() => respondToInvite(group._id, "Accepted")} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700"><Check size={16} />Accept</button><button disabled={workingId === group._id} onClick={() => respondToInvite(group._id, "Declined")} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-200 px-3 py-2 font-semibold text-rose-600 hover:bg-rose-50"><X size={16} />Decline</button></div>}{group.task && <button onClick={() => navigate(`/groups/${group._id}`)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2 font-semibold text-white hover:bg-violet-700"><UsersRound size={16} />Open group task</button>}{(user?.role === "Admin" || isCreator) && !group.task && <button onClick={() => deleteGroup(group._id)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"><Trash2 size={16} />Delete group</button>}</section>;
      })}</div>}

      {showModal && (
        <button
          type="button"
          onClick={() => setShowModal(false)}
          className="fixed left-5 top-24 z-[60] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-lg transition hover:bg-slate-50"
        >
          <ArrowLeft size={16} />
          Back to task groups
        </button>
      )}

      {showModal && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4" onMouseDown={() => setShowModal(false)}><form onSubmit={createGroup} onMouseDown={(event) => event.stopPropagation()} className="mx-auto my-4 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-bold tracking-[0.16em] text-violet-600">NEW TASK GROUP</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Create task group</h2><p className="mt-1 text-sm text-slate-500">All invited members must accept before a task can be assigned.</p></div><button type="button" onClick={() => setShowModal(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button></div>{formError && <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</div>}<label className="mt-5 block text-sm font-semibold text-slate-700">Group name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Login API Team" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal" /></label><div className="mt-5"><p className="text-sm font-semibold text-slate-700">Invite registered employees</p><label className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3"><Search size={17} className="text-slate-400" /><input value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)} placeholder="Search by name, department, or role..." className="w-full bg-transparent py-2.5 text-sm outline-none" /></label><div className="mt-2 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-3">{filteredEmployees.length === 0 ? <p className="py-4 text-center text-sm text-slate-500">No employees found.</p> : filteredEmployees.map((employee) => <label key={employee._id} className={`flex items-center gap-3 rounded-lg px-2 py-2 ${employee.user ? "cursor-pointer hover:bg-slate-50" : "cursor-not-allowed opacity-50"}`}><input type="checkbox" disabled={!employee.user} checked={selectedEmployeeIds.includes(employee._id)} onChange={() => toggleEmployee(employee._id)} className="h-4 w-4" /><span><span className="block text-sm font-semibold text-slate-800">{employee.name}</span><span className="text-xs text-slate-500">{employee.department} · {employee.accessRole || "Employee"}{!employee.user && " · Account not registered"}</span></span></label>)}</div></div><div className="mt-7 flex justify-end gap-3"><button type="button" onClick={() => setShowModal(false)} className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button type="submit" disabled={workingId === "new"} className="rounded-xl bg-violet-600 px-5 py-2.5 font-semibold text-white hover:bg-violet-700 disabled:bg-violet-400">{workingId === "new" ? "Creating..." : "Send invitations"}</button></div></form></div>}
    </div>
  );
}

function StatusBadge({ label, success, danger }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${success ? "bg-emerald-50 text-emerald-700" : danger ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>{label}</span>;
}

export default Groups;
