import { NavLink } from "react-router-dom";
import { CalendarDays, ClipboardList, LayoutDashboard, MessageCircle, Users, X } from "lucide-react";

function getStoredUser() {
  try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; }
}

function Sidebar({ closeMenu }) {
  const user = getStoredUser();
  const canManageEmployees = ["Admin", "HR"].includes(user?.role);
  const canManageTasks = ["Admin", "Manager"].includes(user?.role);
  const canManageLeaves = ["Admin", "HR"].includes(user?.role);
  const menu = [
    { name: "Dashboard", path: "/dashboard", icon: <LayoutDashboard size={20} /> },
    ...(canManageEmployees ? [{ name: "Employees", path: "/employees", icon: <Users size={20} /> }] : []),
    { name: canManageTasks ? "Tasks" : "My Tasks", path: "/tasks", icon: <ClipboardList size={20} /> },
    { name: "Messages", path: "/messages", icon: <MessageCircle size={20} /> },
    { name: canManageLeaves ? "Leaves" : "My Leaves", path: "/leaves", icon: <CalendarDays size={20} /> },
  ];

  return (
    <aside className="h-full w-80 bg-slate-900 p-5 text-white">
      <div className="mb-8 flex items-center justify-between border-b border-slate-700 pb-5">
        <div><p className="text-lg font-bold">Company Portal</p><p className="mt-1 text-xs text-slate-400">{user?.role === "Admin" ? "Administration" : "Employee workspace"}</p></div>
        <button onClick={closeMenu} className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white" aria-label="Close menu"><X size={23} /></button>
      </div>
      <nav className="space-y-2">
        {menu.map((item) => <NavLink key={item.path} to={item.path} onClick={closeMenu} className={({ isActive }) => `flex items-center gap-4 rounded-xl px-4 py-3 font-medium transition ${isActive ? "bg-blue-600 text-white shadow-lg shadow-blue-900/30" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>{item.icon}<span>{item.name}</span></NavLink>)}
      </nav>
    </aside>
  );
}

export default Sidebar;
