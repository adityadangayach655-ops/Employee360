import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ShieldCheck, UserRoundCheck, UsersRound, X } from "lucide-react";
import api from "../services/api";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function AccessRequests() {
  const currentUser = getStoredUser();
  const [users, setUsers] = useState([]);
  const [roleEdits, setRoleEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadUsers = useCallback(async () => {
    try {
      setError("");
      const response = await api.get("/auth/users");
      setUsers(response.data.users || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load account access.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [loadUsers]);

  const counts = useMemo(() => ({
    pending: users.filter((user) => user.accountStatus === "Pending").length,
    active: users.filter((user) => user.accountStatus === "Active").length,
    admins: users.filter(
      (user) => user.accountStatus === "Active" && user.role === "Admin",
    ).length,
  }), [users]);

  const updateAccount = async (id, endpoint, body, fallbackMessage) => {
    try {
      setError("");
      setMessage("");
      setWorkingId(id);
      const response = await api.patch(endpoint, body);
      setUsers((current) => current.map((user) =>
        user.id === id ? response.data.user : user,
      ));
      setMessage(response.data.message || fallbackMessage);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update the account.");
    } finally {
      setWorkingId("");
    }
  };

  const saveRole = (account) => {
    const role = roleEdits[account.id] ?? account.role;
    if (role === account.role) return;
    if (!window.confirm(`Change ${account.name}'s role to ${role}?`)) return;
    void updateAccount(
      account.id,
      `/auth/users/${account.id}/role`,
      { role },
      "Access role updated.",
    );
  };

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-bold tracking-[0.18em] text-blue-600">
          ADMIN ACCESS
        </p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">
          Account requests and roles
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Approve Manager and HR requests, or update an active account's role.
          Public registration cannot create an Admin directly.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Awaiting approval", value: counts.pending, icon: UserRoundCheck, style: "bg-amber-50 text-amber-600" },
          { label: "Active accounts", value: counts.active, icon: UsersRound, style: "bg-blue-50 text-blue-600" },
          { label: "Active Admins", value: counts.admins, icon: ShieldCheck, style: "bg-violet-50 text-violet-600" },
        ].map(({ label, value, icon: Icon, style }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${style}`}><Icon size={20} /></div>
            <p className="mt-4 text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="font-bold text-slate-900">Accounts</h3>
            <p className="mt-1 text-sm text-slate-500">Approve role requests or change an existing user's access.</p>
          </div>
          <button onClick={() => { setLoading(true); void loadUsers(); }} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Refresh</button>
        </div>

        {error && <p role="alert" className="mx-6 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {message && <p className="mx-6 mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}

        <div className="overflow-x-auto">
          <table className="min-w-[940px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500"><tr><th className="px-6 py-4">User</th><th className="px-6 py-4">Requested</th><th className="px-6 py-4">Status</th><th className="px-6 py-4">Role</th><th className="px-6 py-4 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan="5" className="px-6 py-12 text-center text-slate-500">Loading accounts...</td></tr> : users.length === 0 ? <tr><td colSpan="5" className="px-6 py-12 text-center text-slate-500">No accounts found.</td></tr> : users.map((account) => {
                const pending = account.accountStatus === "Pending";
                const currentAccount = currentUser?.id === account.id;
                const selectedRole = roleEdits[account.id] ?? account.role;
                return <tr key={account.id}>
                  <td className="px-6 py-4"><p className="font-semibold text-slate-900">{account.name}</p><p className="mt-1 text-xs text-slate-500">{account.email}</p></td>
                  <td className="px-6 py-4 text-slate-700">{account.requestedRole || "Employee"}</td>
                  <td className="px-6 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${account.accountStatus === "Active" ? "bg-emerald-50 text-emerald-700" : pending ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>{account.accountStatus || "Active"}</span></td>
                  <td className="px-6 py-4">{account.accountStatus === "Active" ? <select disabled={currentAccount || workingId === account.id} value={selectedRole} onChange={(event) => setRoleEdits((current) => ({ ...current, [account.id]: event.target.value }))} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 outline-none focus:border-blue-500 disabled:bg-slate-50"><option>Employee</option><option>Manager</option><option>HR</option><option>Admin</option></select> : <span className="text-slate-400">Set after approval</span>}</td>
                  <td className="px-6 py-4"><div className="flex justify-end gap-2">{pending && <><button disabled={workingId === account.id} onClick={() => void updateAccount(account.id, `/auth/users/${account.id}/approve`, {}, "Account approved.")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700 disabled:bg-emerald-400"><Check size={16} />Approve</button><button disabled={workingId === account.id} onClick={() => void updateAccount(account.id, `/auth/users/${account.id}/reject`, {}, "Account rejected.")} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 font-semibold text-rose-600 hover:bg-rose-50"><X size={16} />Reject</button></>}{account.accountStatus === "Active" && !currentAccount && <button disabled={workingId === account.id || selectedRole === account.role} onClick={() => saveRole(account)} className="rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300">Save role</button>}{currentAccount && <span className="py-2 text-xs text-slate-400">Your account</span>}</div></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

export default AccessRequests;
