const express = require("express");
const Employee = require("../models/Employee");
const Leave = require("../models/Leave");
const Task = require("../models/Task");
const auth = require("../middleware/auth");

const router = express.Router();

router.get("/", auth, async (req, res) => {
  try {
    const canManageEmployees = ["Admin", "HR"].includes(req.user.role);
    const canManageTasks = ["Admin", "Manager"].includes(req.user.role);
    const canManageLeaves = ["Admin", "HR"].includes(req.user.role);
    let taskFilter = {};
    let leaveFilter = {};
    let employees = 0;

    if (canManageEmployees) {
      employees = await Employee.countDocuments();
    }

    if (!canManageTasks || !canManageLeaves) {
      const employee = await Employee.findOne({ user: req.user.id });

      if (!employee) {
        return res.status(403).json({
          message:
            "Your account is not linked to an employee profile. Ask an Admin to create an employee record using your email.",
        });
      }

      if (!canManageTasks) taskFilter = { employee: employee._id };
      if (!canManageLeaves) leaveFilter = { user: req.user.id };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalLeaves, pendingLeaves, totalTasks, pendingTasks, completedTasks, overdueTasks, recentTasks, recentLeaves] = await Promise.all([
      Leave.countDocuments(leaveFilter),
      Leave.countDocuments({ ...leaveFilter, status: "Pending" }),
      Task.countDocuments(taskFilter),
      Task.countDocuments({ ...taskFilter, status: "Pending" }),
      Task.countDocuments({ ...taskFilter, status: "Completed" }),
      Task.countDocuments({
        ...taskFilter,
        status: "Pending",
        dueDate: { $lt: today },
      }),
      Task.find(taskFilter)
        .populate("employee", "name email department role")
        .sort({ createdAt: -1 })
        .limit(5),
      Leave.find(leaveFilter).sort({ createdAt: -1 }).limit(5),
    ]);

    res.json({
      permissions: {
        canManageEmployees,
        canManageTasks,
        canManageLeaves,
      },
      employees,
      totalLeaves,
      pendingLeaves,
      totalTasks,
      pendingTasks,
      completedTasks,
      overdueTasks,
      recentTasks,
      recentLeaves,
    });
  } catch (err) {
    res.status(500).json({ message: "Unable to load dashboard data" });
  }
});

module.exports = router;
