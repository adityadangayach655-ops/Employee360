const express = require("express");
const Leave = require("../models/Leave");
const Employee = require("../models/Employee");
const User = require("../models/User");
const Notification = require("../models/Notification");
const auth = require("../middleware/auth");

const router = express.Router();

const leaveTypes = ["Casual", "Sick", "Vacation", "Work From Home", "Other"];

const getEmployeeProfile = (userId) => Employee.findOne({ user: userId });

const toUtcMidnight = (date) =>
  Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

const calculateTotalDays = (startDate, endDate) =>
  Math.floor((toUtcMidnight(endDate) - toUtcMidnight(startDate)) / 86400000) +
  1;

// Notification errors never block a leave request or status decision.
const notifyAdminsAboutLeave = async (leave) => {
  try {
    const managers = await User.find({
      role: { $in: ["Admin", "HR"] },
    }).select("_id");

    if (!managers.length) return;

    await Notification.insertMany(
      managers.map((manager) => ({
        recipient: manager._id,
        type: "leave_requested",
        message: `${leave.employee} submitted a ${leave.leaveType || "leave"} request.`,
        link: "/leaves",
      })),
    );
  } catch (err) {
    console.error("Leave-request notification failed:", err.message);
  }
};

const notifyEmployeeAboutLeaveStatus = async (leave) => {
  try {
    if (!leave.user) return;

    const statusText =
      leave.status === "Pending"
        ? "moved back to pending"
        : leave.status.toLowerCase();

    await Notification.create({
      recipient: leave.user,
      type: "leave_status",
      message: `Your ${leave.leaveType || "leave"} request was ${statusText}.`,
      link: "/leaves",
    });
  } catch (err) {
    console.error("Leave-status notification failed:", err.message);
  }
};

const canManageLeaves = (role) => ["Admin", "HR"].includes(role);

// Admin and HR see all leave requests. Everyone else sees only their own.
router.get("/", auth, async (req, res) => {
  try {
    const filter = canManageLeaves(req.user.role) ? {} : { user: req.user.id };
    const leaves = await Leave.find(filter).sort({ createdAt: -1 });
    res.json(leaves);
  } catch (err) {
    res.status(500).json({ message: "Unable to load leave requests" });
  }
});

// Every active employee profile can create its own request.
router.post("/", auth, async (req, res) => {
  try {
    const reason = String(req.body.reason || "").trim();
    const leaveType = String(req.body.leaveType || "").trim();
    const startDate = new Date(req.body.startDate);
    const endDate = new Date(req.body.endDate);

    if (!reason) {
      return res.status(400).json({ message: "Leave reason is required" });
    }

    if (!leaveTypes.includes(leaveType)) {
      return res.status(400).json({ message: "Select a valid leave type" });
    }

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return res.status(400).json({
        message: "Start date and end date are required",
      });
    }

    const totalDays = calculateTotalDays(startDate, endDate);
    if (totalDays < 1) {
      return res.status(400).json({
        message: "End date must be the same as or after the start date",
      });
    }

    const employee = await getEmployeeProfile(req.user.id);
    if (!employee) {
      return res.status(403).json({
        message:
          "Your account is not linked to an employee profile. Ask an Admin to create an employee record using your email.",
      });
    }

    const leave = await Leave.create({
      employee: employee.name,
      user: req.user.id,
      reason,
      leaveType,
      startDate,
      endDate,
      totalDays,
      status: "Pending",
    });

    await notifyAdminsAboutLeave(leave);

    res.status(201).json(leave);
  } catch (err) {
    res.status(400).json({ message: "Unable to create leave request" });
  }
});

// Admin and HR can change only the decision. Reason and dates cannot be changed here.
router.put("/:id", auth, auth.authorize("Admin", "HR"), async (req, res) => {
  try {
    const { status } = req.body;

    if (!["Pending", "Approved", "Rejected"].includes(status)) {
      return res.status(400).json({ message: "Invalid leave status" });
    }

    const previousLeave = await Leave.findById(req.params.id);
    if (!previousLeave) {
      return res.status(404).json({ message: "Leave request not found" });
    }

    const leave = await Leave.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status,
          approvedDate: status === "Approved" ? new Date() : null,
        },
      },
      { new: true, runValidators: true },
    );

    if (previousLeave.status !== leave.status) {
      await notifyEmployeeAboutLeaveStatus(leave);
    }

    res.json(leave);
  } catch (err) {
    res.status(400).json({ message: "Unable to update leave status" });
  }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    let filter = { _id: req.params.id };

    if (!canManageLeaves(req.user.role)) {
      filter = { ...filter, user: req.user.id, status: "Pending" };
    }

    const leave = await Leave.findOneAndDelete(filter);
    if (!leave) {
      return res.status(404).json({
        message: "Leave request not found or cannot be deleted",
      });
    }

    res.json({ message: "Leave request deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "Unable to delete leave request" });
  }
});

module.exports = router;
