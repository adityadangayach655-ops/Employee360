const express = require("express");
const Employee = require("../models/Employee");
const Notification = require("../models/Notification");
const Task = require("../models/Task");
const TaskGroup = require("../models/TaskGroup");
const auth = require("../middleware/auth");

const router = express.Router();
const canManageGroups = (role) => ["Admin", "Manager"].includes(role);
const allMembersAccepted = (group) =>
  group.members.length > 0 && group.members.every((member) => member.status === "Accepted" && member.user);

const groupDetails = (query) =>
  query
    .populate("createdBy", "name email role")
    .populate({
      path: "task",
      select: "title description priority status dueDate assignmentType memberProgress",
      populate: [
        {
          path: "memberProgress.employee",
          select: "name email department accessRole",
        },
        {
          path: "memberProgress.user",
          select: "name email",
        },
      ],
    })
    .populate("members.employee", "name email department accessRole")
    .populate("members.user", "name email");

const userCanAccessGroup = (group, user) =>
  user.role === "Admin" ||
  String(group.createdBy?._id || group.createdBy) === String(user.id) ||
  group.members.some(
    (member) =>
      String(member.user?._id || member.user) === String(user.id) &&
      member.status !== "Declined",
  );

const notifyInvitedEmployees = async (group) => {
  const notifications = group.members
    .filter((member) => member.user)
    .map((member) => ({
      recipient: member.user,
      type: "group_invite",
      message: `You were invited to join the group “${group.name}”.`,
      link: "/groups",
    }));

  if (notifications.length) await Notification.insertMany(notifications);
};

const notifyInvitedEmployee = async (group, employee) => {
  if (!employee.user) return;

  await Notification.create({
    recipient: employee.user,
    type: "group_invite",
    message: `You were invited to join the group "${group.name}".`,
    link: "/groups",
  });
};

// Users see groups they created or groups they were invited to. Admin sees all.
router.get("/", auth, async (req, res) => {
  try {
    const filter = req.user.role === "Admin"
      ? {}
      : {
          $or: [
            { createdBy: req.user.id },
            { members: { $elemMatch: { user: req.user.id, status: { $ne: "Declined" } } } },
          ],
        };

    const groups = await groupDetails(TaskGroup.find(filter).sort({ createdAt: -1 }));
    res.json(groups);
  } catch (err) {
    res.status(500).json({ message: "Unable to load groups" });
  }
});

// Admin/Manager create a group and send invitations. Every invited person must
// accept before the group can be assigned a task.
router.post("/", auth, auth.authorize("Admin", "Manager"), async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const employeeIds = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : [];
    const uniqueIds = [...new Set(employeeIds.map(String))];

    if (!name || name.length < 2) {
      return res.status(400).json({ message: "Group name must be at least 2 characters" });
    }
    if (!uniqueIds.length) {
      return res.status(400).json({ message: "Invite at least one employee" });
    }

    const employees = await Employee.find({ _id: { $in: uniqueIds } }).select("_id user");
    if (employees.length !== uniqueIds.length) {
      return res.status(400).json({ message: "One or more selected employees do not exist" });
    }
    if (employees.some((employee) => !employee.user)) {
      return res.status(400).json({
        message: "Every invited employee must have a registered account before they can join a task group",
      });
    }

    const group = await TaskGroup.create({
      name,
      createdBy: req.user.id,
      members: employees.map((employee) => ({
        employee: employee._id,
        user: employee.user || null,
        status: "Pending",
      })),
    });

    await notifyInvitedEmployees(group);
    const populatedGroup = await groupDetails(TaskGroup.findById(group._id));
    res.status(201).json(populatedGroup);
  } catch (err) {
    res.status(400).json({ message: "Unable to create group" });
  }
});

router.get("/:id", auth, async (req, res) => {
  try {
    const storedGroup = await TaskGroup.findById(req.params.id);
    if (!storedGroup) return res.status(404).json({ message: "Group not found" });
    if (!userCanAccessGroup(storedGroup, req.user)) {
      return res.status(403).json({ message: "You do not have access to this group" });
    }

    // Backfill legacy group tasks that were created before per-member
    // completion was introduced, so their first visit has a correct checklist.
    if (storedGroup.task) {
      const task = await Task.findById(storedGroup.task);
      if (task && task.assignmentType === "Group" && !task.memberProgress.length) {
        task.memberProgress = storedGroup.members
          .filter((member) => member.status === "Accepted" && member.user)
          .map((member) => ({
            employee: member.employee,
            user: member.user,
            status: "Pending",
            completedAt: null,
          }));
        task.status = "Pending";
        await task.save();
      }
    }

    const group = await groupDetails(TaskGroup.findById(req.params.id));
    res.json(group);
  } catch (err) {
    res.status(400).json({ message: "Unable to load group" });
  }
});

// An invited employee accepts or declines their own invitation only.
router.patch("/:id/respond", auth, async (req, res) => {
  try {
    const response = String(req.body.response || "").trim();
    if (!["Accepted", "Declined"].includes(response)) {
      return res.status(400).json({ message: "Response must be Accepted or Declined" });
    }

    const group = await TaskGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });

    const member = group.members.find(
      (item) => String(item.user) === String(req.user.id),
    );
    if (!member) return res.status(403).json({ message: "You are not invited to this group" });
    if (member.status !== "Pending") {
      return res.status(400).json({ message: "You already responded to this invitation" });
    }

    member.status = response;
    member.respondedAt = new Date();
    await group.save();

    // When a pending member accepts after a task was already assigned, add
    // that member to the task's completion checklist. This deliberately
    // reopens a completed task because the full group must now finish it.
    if (response === "Accepted" && group.task) {
      const task = await Task.findById(group.task);

      if (task && task.assignmentType === "Group") {
        const alreadyTracked = task.memberProgress.some(
          (progress) => String(progress.user) === String(member.user),
        );

        if (!alreadyTracked) {
          task.memberProgress.push({
            employee: member.employee,
            user: member.user,
            status: "Pending",
            completedAt: null,
          });
          task.status = "Pending";
          await task.save();
        }
      }
    }

    res.json(await groupDetails(TaskGroup.findById(group._id)));
  } catch (err) {
    res.status(400).json({ message: "Unable to update invitation" });
  }
});

// Before task assignment, an Admin or the Manager who created the group can
// remove a declined/pending member and invite a replacement.
router.patch("/:id/members", auth, auth.authorize("Admin", "Manager"), async (req, res) => {
  try {
    const group = await TaskGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });
    if (req.user.role !== "Admin" && String(group.createdBy) !== String(req.user.id)) {
      return res.status(403).json({ message: "Managers can update only groups they created" });
    }
    if (group.task) {
      return res.status(400).json({ message: "Group members are locked once a task is assigned" });
    }

    const action = String(req.body.action || "");
    const employeeId = String(req.body.employeeId || "");
    const employee = await Employee.findById(employeeId).select("_id user");
    if (!employee) return res.status(404).json({ message: "Employee not found" });

    if (action === "remove") {
      if (group.members.length <= 1) {
        return res.status(400).json({ message: "A task group needs at least one invited employee" });
      }
      const beforeCount = group.members.length;
      group.members = group.members.filter((member) => String(member.employee) !== String(employee._id));
      if (group.members.length === beforeCount) {
        return res.status(404).json({ message: "This employee is not a member of the group" });
      }
      await group.save();
      return res.json(await groupDetails(TaskGroup.findById(group._id)));
    }

    if (action === "add") {
      if (!employee.user) {
        return res.status(400).json({ message: "The employee must register an account before they can be invited" });
      }
      if (group.members.some((member) => String(member.employee) === String(employee._id))) {
        return res.status(400).json({ message: "This employee is already in the group" });
      }

      group.members.push({
        employee: employee._id,
        user: employee.user,
        status: "Pending",
        respondedAt: null,
      });
      await group.save();
      await notifyInvitedEmployee(group, employee);
      return res.json(await groupDetails(TaskGroup.findById(group._id)));
    }

    return res.status(400).json({ message: "Action must be add or remove" });
  } catch {
    res.status(400).json({ message: "Unable to update group members" });
  }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    const group = await TaskGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });
    if (req.user.role !== "Admin" && String(group.createdBy) !== String(req.user.id)) {
      return res.status(403).json({ message: "Only the group creator or an Admin can delete this group" });
    }
    if (group.task) {
      return res.status(400).json({ message: "Delete or reassign the linked task before deleting this group" });
    }

    await group.deleteOne();
    res.json({ message: "Group deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "Unable to delete group" });
  }
});

module.exports = router;
