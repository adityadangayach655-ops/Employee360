import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Edit,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

const leaveTypes = ["Casual", "Sick", "Vacation", "Work From Home", "Other"];

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function formatDate(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function calculateTotalDays(startDate, endDate) {
  if (!startDate || !endDate) return 0;

  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;

  return Math.floor((end - start) / 86400000) + 1;
}

function Leaves() {
  const user = getStoredUser();
  const canManageLeaves = ["Admin", "HR"].includes(user?.role);

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editLeaveId, setEditLeaveId] = useState(null);
  const [editStatus, setEditStatus] = useState("Pending");
  const [leaveType, setLeaveType] = useState("Casual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [reason, setReason] = useState("");
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");

  const getErrorMessage = (err) =>
    err.response?.data?.message || "Something went wrong. Please try again.";

  useEffect(() => {
    let isMounted = true;

    const loadLeaves = async () => {
      try {
        const res = await api.get("/leaves");
        if (isMounted) setLeaves(res.data || []);
      } catch (err) {
        if (isMounted) setPageError(getErrorMessage(err));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadLeaves();

    return () => {
      isMounted = false;
    };
  }, []);

  const closeModal = () => {
    setShowModal(false);
    setEditLeaveId(null);
    setEditStatus("Pending");
    setLeaveType("Casual");
    setStartDate("");
    setEndDate("");
    setReason("");
    setFormError("");
  };

  const openModal = () => {
    setEditLeaveId(null);
    setEditStatus("Pending");
    setLeaveType("Casual");
    setStartDate("");
    setEndDate("");
    setReason("");
    setFormError("");
    setShowModal(true);
  };

  // Admin can change a prior approval/rejection without changing the reason.
  const openEditLeave = (leave) => {
    setEditLeaveId(leave._id);
    setEditStatus(leave.status || "Pending");
    setReason(leave.reason || "");
    setLeaveType(leave.leaveType || "Casual");
    setStartDate(
      leave.startDate
        ? new Date(leave.startDate).toISOString().slice(0, 10)
        : "",
    );
    setEndDate(
      leave.endDate ? new Date(leave.endDate).toISOString().slice(0, 10) : "",
    );
    setFormError("");
    setShowModal(true);
  };

  const applyLeave = async (event) => {
    event.preventDefault();

    if (editLeaveId) {
      try {
        setFormError("");
        const res = await api.put(`/leaves/${editLeaveId}`, {
          status: editStatus,
        });
        setLeaves((current) =>
          current.map((leave) =>
            leave._id === editLeaveId ? res.data : leave,
          ),
        );
        closeModal();
      } catch (err) {
        setFormError(getErrorMessage(err));
      }

      return;
    }

    if (!reason.trim()) {
      setFormError("Please provide a reason for this leave request.");
      return;
    }

    const totalDays = calculateTotalDays(startDate, endDate);
    if (!startDate || !endDate || totalDays < 1) {
      setFormError(
        "Choose an end date that is the same as or after the start date.",
      );
      return;
    }

    try {
      setFormError("");
      const res = await api.post("/leaves", {
        reason: reason.trim(),
        leaveType,
        startDate,
        endDate,
      });
      setLeaves((current) => [res.data, ...current]);
      closeModal();
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const updateStatus = async (id, status) => {
    try {
      setPageError("");
      const res = await api.put(`/leaves/${id}`, { status });
      setLeaves((current) =>
        current.map((leave) => (leave._id === id ? res.data : leave)),
      );
    } catch (err) {
      setPageError(getErrorMessage(err));
    }
  };

  const deleteLeave = async (id) => {
    const message = canManageLeaves
      ? "Delete this leave request?"
      : "Cancel this leave request?";
    if (!window.confirm(message)) return;

    try {
      setPageError("");
      await api.delete(`/leaves/${id}`);
      setLeaves((current) => current.filter((leave) => leave._id !== id));
    } catch (err) {
      setPageError(getErrorMessage(err));
    }
  };

  const filteredLeaves = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return leaves.filter((leave) => {
      const matchesSearch =
        String(leave.employee || "")
          .toLowerCase()
          .includes(searchValue) ||
        String(leave.reason || "")
          .toLowerCase()
          .includes(searchValue);
      const matchesStatus = filter === "All" || leave.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [filter, leaves, search]);

  const pending = leaves.filter((leave) => leave.status === "Pending").length;
  const approved = leaves.filter((leave) => leave.status === "Approved").length;
  const rejected = leaves.filter((leave) => leave.status === "Rejected").length;
  const tableColumns = canManageLeaves ? 7 : 6;

  const statusStyle = (status) => {
    if (status === "Approved")
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    if (status === "Rejected") return "border-red-200 bg-red-50 text-red-700";
    return "border-amber-200 bg-amber-50 text-amber-700";
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 pb-6">
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between lg:p-8">
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-blue-600">
            TIME OFF
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {canManageLeaves ? "Leave requests" : "My leave requests"}
          </h1>
          <p className="mt-2 text-slate-500">
            {canManageLeaves
              ? "Review requests and keep leave decisions organised."
              : "Apply for leave and track each request from one place."}
          </p>
        </div>
        {!canManageLeaves && (
          <button
            onClick={openModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-100"
          >
            <Plus size={18} />
            Apply for leave
          </button>
        )}
      </section>

      {pageError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle size={18} />
          {pageError}
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            label: "Pending",
            value: pending,
            helper: "Waiting for a decision",
            Icon: Clock3,
            iconClass: "bg-amber-50 text-amber-600",
            borderClass: "border-amber-100",
          },
          {
            label: "Approved",
            value: approved,
            helper: "Requests approved",
            Icon: CheckCircle2,
            iconClass: "bg-emerald-50 text-emerald-600",
            borderClass: "border-emerald-100",
          },
          {
            label: "Rejected",
            value: rejected,
            helper: "Requests declined",
            Icon: XCircle,
            iconClass: "bg-red-50 text-red-600",
            borderClass: "border-red-100",
          },
        ].map(({ label, value, helper, Icon, iconClass, borderClass }) => (
          <div
            key={label}
            className={`rounded-2xl border ${borderClass} bg-white p-5 shadow-sm`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {value}
                </p>
                <p className="mt-1 text-sm text-slate-500">{helper}</p>
              </div>
              <div className={`rounded-xl p-3 ${iconClass}`}>
                <Icon size={22} />
              </div>
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-blue-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-50">
          <Search size={19} className="shrink-0 text-slate-400" />
          <span className="sr-only">Search leave requests</span>
          <input
            className="w-full bg-transparent py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
            placeholder={
              canManageLeaves
                ? "Search by employee or reason..."
                : "Search by reason..."
            }
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          aria-label="Filter by leave status"
          className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="All">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[940px] w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                {canManageLeaves && <th className="px-6 py-4">Employee</th>}
                <th className="px-6 py-4">Reason</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Leave dates</th>
                <th className="px-6 py-4">Applied</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={tableColumns}
                    className="px-6 py-14 text-center text-slate-500"
                  >
                    Loading leave requests…
                  </td>
                </tr>
              ) : filteredLeaves.length === 0 ? (
                <tr>
                  <td
                    colSpan={tableColumns}
                    className="px-6 py-14 text-center text-slate-500"
                  >
                    No leave requests match these filters.
                  </td>
                </tr>
              ) : (
                filteredLeaves.map((leave) => (
                  <tr
                    key={leave._id}
                    className="transition hover:bg-slate-50/80"
                  >
                    {canManageLeaves && (
                      <td className="px-6 py-4 font-semibold text-slate-800">
                        {leave.employee}
                      </td>
                    )}
                    <td className="max-w-md px-6 py-4 text-slate-700">
                      {leave.reason}
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700">
                        {leave.leaveType || "Not specified"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      <p>
                        {leave.startDate && leave.endDate
                          ? `${formatDate(leave.startDate)} - ${formatDate(leave.endDate)}`
                          : "Not specified"}
                      </p>
                      {leave.totalDays && (
                        <p className="mt-1 text-xs font-medium text-slate-500">
                          {leave.totalDays}{" "}
                          {leave.totalDays === 1 ? "day" : "days"}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays size={16} className="text-slate-400" />
                        {formatDate(leave.appliedDate || leave.createdAt)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${statusStyle(leave.status)}`}
                      >
                        {leave.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        {canManageLeaves ? (
                          <>
                            {leave.status === "Pending" && (
                              <>
                                <button
                                  onClick={() =>
                                    updateStatus(leave._id, "Approved")
                                  }
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-100"
                                  aria-label={`Approve ${leave.employee}'s request`}
                                  title="Approve request"
                                >
                                  <Check size={16} />
                                </button>
                                <button
                                  onClick={() =>
                                    updateStatus(leave._id, "Rejected")
                                  }
                                  className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition hover:bg-red-100"
                                  aria-label={`Reject ${leave.employee}'s request`}
                                  title="Reject request"
                                >
                                  <X size={16} />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => openEditLeave(leave)}
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                              aria-label={`Edit ${leave.employee}'s leave status`}
                              title="Edit status"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => deleteLeave(leave._id)}
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${leave.employee}'s request`}
                              title="Delete request"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        ) : leave.status === "Pending" ? (
                          <button
                            onClick={() => deleteLeave(leave._id)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            Cancel request
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">
                            No action available
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showModal && (!canManageLeaves || editLeaveId) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
          onMouseDown={closeModal}
        >
          <form
            onSubmit={applyLeave}
            onMouseDown={(event) => event.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-modal-title"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[0.16em] text-blue-600">
                  TIME OFF REQUEST
                </p>
                <h2
                  id="leave-modal-title"
                  className="mt-1 text-2xl font-bold text-slate-900"
                >
                  {editLeaveId ? "Edit leave status" : "Apply for leave"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {editLeaveId
                    ? "Only the leave status can be updated by an administrator."
                    : "Your request will be sent to an administrator for review."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>
            {formError && (
              <div
                role="alert"
                className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                <AlertCircle size={17} />
                {formError}
              </div>
            )}
            {editLeaveId ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  <p className="font-semibold text-slate-900">Leave reason</p>
                  <p className="mt-2 text-slate-600">
                    {reason || "No reason provided."}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs">
                    <p>
                      <span className="block font-semibold text-slate-900">
                        Leave type
                      </span>
                      {leaveType || "Not specified"}
                    </p>
                    <p>
                      <span className="block font-semibold text-slate-900">
                        Requested dates
                      </span>
                      {startDate && endDate
                        ? `${formatDate(startDate)} - ${formatDate(endDate)}`
                        : "Not specified"}
                    </p>
                  </div>
                </div>
                <label className="block text-sm font-semibold text-slate-700">
                  Leave status
                  <select
                    value={editStatus}
                    onChange={(event) => setEditStatus(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Reason for leave
                  <textarea
                    value={reason}
                    onChange={(event) => {
                      setReason(event.target.value);
                      setFormError("");
                    }}
                    placeholder="Briefly describe why you need time off."
                    rows="4"
                    className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Leave type
                  <select
                    value={leaveType}
                    onChange={(event) => setLeaveType(event.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  >
                    {leaveTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-700">
                    Start date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    End date
                    <input
                      type="date"
                      min={startDate || undefined}
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                    />
                  </label>
                </div>
                {calculateTotalDays(startDate, endDate) > 0 && (
                  <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700">
                    Total leave: {calculateTotalDays(startDate, endDate)}{" "}
                    {calculateTotalDays(startDate, endDate) === 1
                      ? "day"
                      : "days"}
                  </p>
                )}
              </div>
            )}
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl px-4 py-2.5 font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-100"
              >
                {editLeaveId ? "Save status" : "Submit request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default Leaves;
