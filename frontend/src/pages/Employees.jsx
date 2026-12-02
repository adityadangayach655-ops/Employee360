import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Mail,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import api from "../services/api";
import AccessRequests from "../components/AccessRequests";

const emptyForm = {
  name: "",
  email: "",
  role: "",
  department: "",
  accessRole: "Employee",
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

const getErrorMessage = (err) =>
  err.response?.data?.message || "Something went wrong. Please try again.";

function RoleBadge({ role }) {
  const className = {
    Admin: "bg-rose-50 text-rose-700",
    Manager: "bg-violet-50 text-violet-700",
    HR: "bg-sky-50 text-sky-700",
    Employee: "bg-emerald-50 text-emerald-700",
  }[role] || "bg-slate-100 text-slate-700";
  return <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${className}`}>{role || "Employee"}</span>;
}

function Employees() {
  const user = getStoredUser();
  const isAdmin = user?.role === "Admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = isAdmin && searchParams.get("tab") === "access" ? "access" : "directory";
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All");
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    let active = true;
    const loadEmployees = async () => {
      try {
        const response = await api.get("/employees", {
          params: { page, limit: 10, search, department },
        });
        if (!active) return;
        setEmployees(response.data.employees || []);
        setTotal(response.data.total || 0);
        setTotalPages(response.data.totalPages || 1);
        setPageError("");
      } catch (err) {
        if (active) setPageError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    const timerId = window.setTimeout(() => void loadEmployees(), 0);
    return () => { active = false; window.clearTimeout(timerId); };
  }, [department, page, refreshKey, search]);

  const departments = useMemo(
    () => ["All", ...new Set(employees.map((employee) => employee.department).filter(Boolean))],
    [employees],
  );

  const switchTab = (tab) => {
    setSearchParams(tab === "access" ? { tab: "access" } : {});
  };

  const closeModal = () => {
    setShowModal(false);
    setEditId(null);
    setForm(emptyForm);
    setFormError("");
  };

  const openAddModal = () => {
    setEditId(null);
    setForm(emptyForm);
    setFormError("");
    setShowModal(true);
  };

  const openEditModal = (employee) => {
    setEditId(employee._id);
    setForm({
      name: employee.name || "",
      email: employee.email || "",
      role: employee.role || "",
      department: employee.department || "",
      accessRole: employee.accessRole || "Employee",
    });
    setFormError("");
    setShowModal(true);
  };

  const saveEmployee = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.role.trim() || !form.department.trim()) {
      setFormError("Please complete every field.");
      return;
    }
    if (!emailPattern.test(form.email.trim())) {
      setFormError("Enter a valid email address.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      role: form.role.trim(),
      department: form.department.trim(),
      accessRole: form.accessRole,
    };

    try {
      if (editId) await api.put(`/employees/${editId}`, payload);
      else await api.post("/employees", payload);
      closeModal();
      setLoading(true);
      if (page !== 1) setPage(1);
      else setRefreshKey((current) => current + 1);
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const deleteEmployee = async (id) => {
    if (!window.confirm("Delete this employee and their linked account access? They will no longer be able to sign in.")) return;
    try {
      await api.delete(`/employees/${id}`);
      setLoading(true);
      if (employees.length === 1 && page > 1) setPage((current) => current - 1);
      else setRefreshKey((current) => current + 1);
    } catch (err) {
      setPageError(getErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 pb-6">
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between lg:p-8">
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-blue-600">WORKFORCE DIRECTORY</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Employees</h1>
          <p className="mt-2 text-slate-500">The directory is automatically sorted by position: Admin, Manager, HR, then Employee.</p>
        </div>
        <button onClick={openAddModal} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={18} />Add employee</button>
      </section>

      {isAdmin && <div className="flex w-fit rounded-xl border border-slate-200 bg-white p-1 shadow-sm"><button onClick={() => switchTab("directory")} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "directory" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>Employee directory</button><button onClick={() => switchTab("access")} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "access" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>Account access</button></div>}

      {activeTab === "access" ? <AccessRequests /> : <>
        {pageError && <div role="alert" className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle size={18} />{pageError}</div>}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[{ label: "Total employees", value: total, detail: "People in your directory", icon: Users, color: "bg-blue-50 text-blue-600" }, { label: "Visible records", value: employees.length, detail: "On the current page", icon: Building2, color: "bg-slate-100 text-slate-600" }, { label: "Result pages", value: totalPages, detail: "Refine results using filters", icon: Search, color: "bg-violet-50 text-violet-600" }].map(({ label, value, detail, icon: Icon, color }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p><p className="mt-1 text-sm text-slate-500">{detail}</p></div><div className={`rounded-xl p-3 ${color}`}><Icon size={22} /></div></div></div>)}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-col gap-3 md:flex-row"><label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-blue-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50"><Search size={19} className="shrink-0 text-slate-400" /><input className="w-full bg-transparent py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search by employee name, email, or job title..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label><label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-600"><Building2 size={18} className="text-slate-400" /><select className="min-w-40 bg-transparent py-3 outline-none" value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }}>{departments.map((item) => <option key={item} value={item}>{item}</option>)}</select></label></div></section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="min-w-[1040px] w-full text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-bold uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-4">Employee</th><th className="px-6 py-4">Email address</th><th className="px-6 py-4">Position</th><th className="px-6 py-4">Job title</th><th className="px-6 py-4">Department</th><th className="px-6 py-4 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{loading ? <tr><td colSpan="6" className="px-6 py-14 text-center text-slate-500">Loading employees...</td></tr> : employees.length === 0 ? <tr><td colSpan="6" className="px-6 py-14 text-center text-slate-500">No employees match these filters.</td></tr> : employees.map((employee) => <tr key={employee._id} className="transition hover:bg-slate-50/80"><td className="px-6 py-4"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 font-bold text-white">{employee.name?.charAt(0)?.toUpperCase() || "E"}</div><span className="font-semibold text-slate-800">{employee.name}</span></div></td><td className="px-6 py-4 text-slate-600"><span className="inline-flex items-center gap-2"><Mail size={16} className="text-slate-400" />{employee.email}</span></td><td className="px-6 py-4"><RoleBadge role={employee.accessRole} /></td><td className="px-6 py-4"><span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700">{employee.role}</span></td><td className="px-6 py-4"><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">{employee.department}</span></td><td className="px-6 py-4"><div className="flex justify-end gap-2"><button onClick={() => openEditModal(employee)} className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-700 hover:bg-amber-100" aria-label={`Edit ${employee.name}`}><Edit3 size={16} /></button><button onClick={() => deleteEmployee(employee._id)} className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100" aria-label={`Delete ${employee.name}`}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div><div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-500">Page <span className="font-semibold text-slate-700">{page}</span> of <span className="font-semibold text-slate-700">{totalPages}</span></p><div className="flex gap-2"><button disabled={page === 1 || loading} onClick={() => setPage((current) => current - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"><ChevronLeft size={16} />Previous</button><button disabled={page === totalPages || loading} onClick={() => setPage((current) => current + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45">Next<ChevronRight size={16} /></button></div></div></section>
      </>}

      {showModal && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4" onMouseDown={closeModal}><form onSubmit={saveEmployee} onMouseDown={(event) => event.stopPropagation()} className="mx-auto my-4 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true"><div className="mb-6 flex items-start justify-between gap-4"><div><p className="text-xs font-bold tracking-[0.16em] text-blue-600">EMPLOYEE PROFILE</p><h2 className="mt-1 text-2xl font-bold text-slate-900">{editId ? "Edit employee" : "Add employee"}</h2></div><button type="button" onClick={closeModal} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close dialog"><X size={20} /></button></div>{formError && <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle size={17} />{formError}</div>}<div className="space-y-4">{[{ key: "name", label: "Full name", type: "text", placeholder: "e.g. Aarvi Dangayach" }, { key: "email", label: "Email address", type: "email", placeholder: "name@company.com" }, { key: "role", label: "Job role", type: "text", placeholder: "e.g. Frontend Developer" }, { key: "department", label: "Department", type: "text", placeholder: "e.g. Engineering" }].map((field) => <label key={field.key} className="block text-sm font-semibold text-slate-700">{field.label}<input type={field.type} placeholder={field.placeholder} value={form[field.key]} onChange={(event) => { setForm((current) => ({ ...current, [field.key]: event.target.value })); setFormError(""); }} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50" /></label>)}{isAdmin && !editId && <label className="block text-sm font-semibold text-slate-700">Access role<select value={form.accessRole} onChange={(event) => setForm((current) => ({ ...current, accessRole: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"><option>Employee</option><option>Manager</option><option>HR</option></select><span className="mt-1 block text-xs font-normal text-slate-500">Manager or HR access is pre-approved when this person registers using the same email.</span></label>}</div><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={closeModal} className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button type="submit" className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700">{editId ? "Save changes" : "Add employee"}</button></div></form></div>}
    </div>
  );
}

export default Employees;
