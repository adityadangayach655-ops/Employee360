import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
// removed unused import

function DashboardLayout() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}

      <Navbar onMenuClick={() => setOpen(true)} />

      {/* Overlay */}

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="
          fixed
          inset-0
          top-20
          z-40
          bg-black/40
          "
        />
      )}

      {/* Sidebar */}

      <div
        className={`
        fixed
        top-20
        left-0
        z-50
        h-[calc(100vh-80px)]
        transition-transform
        duration-300
        ease-in-out
        ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <Sidebar closeMenu={() => setOpen(false)} />
      </div>

      {/* Page Content */}

      <main
        className="
        p-6
        "
      >
        <Outlet />
      </main>
    </div>
  );
}

export default DashboardLayout;
