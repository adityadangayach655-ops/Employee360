const express = require("express");
const Employee = require("../models/Employee");
const Notification = require("../models/Notification");
const Task = require("../models/Task");
const TaskGroup = require("../models/TaskGroup");
const auth = require("../middleware/auth");

const router = express.Router();
const taskFields = [
  "assignmentType",
  "employee",
  "group",
  "title",
  "description",
  "priority",
  "dueDate",
];
const canManageTasks = (role) => ["Admin", "Manager"].includes(role);

const populateTask = (query) =>
  query
    .populate("employee", "name email department role accessRole user")
    .populate("group", "name members task")
    .populate("memberProgress.employee", "name email department accessRole")
    .populate("memberProgress.user", "name email");

const getEmployeeProfile = (userId) => Employee.findOne({ user: userId });

const acceptedMembers = (group) =>
  group.members.filter((member) => member.status === "Accepted" && member.user);

const allMembersAccepted = (group) =>
  group.members.length > 0 && group.members.every((member) => member.status === "Accepted" && member.user);

const buildMemberProgress = (group) =>
  acceptedMembers(group).map((member) => ({
    employee: member.employee,
    user: member.user,
    status: "Pending",
    completedAt: null,
  }));

const getEmployeeTaskFilter = async (userId) => {
  const employee = await getEmployeeProfile(userId);
  if (!employee) return null;

  const acceptedGroupIds = await TaskGroup.distinct("_id", {
    members: { $elemMatch: { user: userId, status: "Accepted" } },
  });

  return {
    $or: [
      { assignmentType: { $ne: "Group" }, employee: employee._id },
      { assignmentType: "Group", group: { $in: acceptedGroupIds } },
    ],
  };
};

const cleanTaskData = (body) => {
  const data = {};

  taskFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(body, field)) data[field] = body[field];
  });

  if (typeof data.title === "string") data.title = data.title.trim();
  if (typeof data.description === "string") data.description = data.description.trim();

  if (data.assignmentType && !["Individual", "Group"].includes(data.assignmentType)) {
    throw new Error("Select Individual or Group assignment");
  }

  if (Object.prototype.hasOwnProperty.call(data, "dueDate")) {
    if (!data.dueDate) {
      data.dueDate = null;
    } else {
      const dueDate = new Date(data.dueDate);
      if (Number.isNaN(dueDate.getTime())) throw new Error("Enter a valid due date");
      data.dueDate = dueDate;
    }
  }

  return data;
};

const validateGroupForTask = async (groupId, user) => {
  const group = await TaskGroup.findById(groupId);

  if (!group) throw new Error("Selected group was not found");
  if (user.role !== "Admin" && String(group.createdBy) !== String(user.id)) {
    throw new Error("Managers can assign only groups they created");
  }
  if (group.task) throw new Error("This group is already linked to another task");
  if (!allMembersAccepted(group)) {
    throw new Error("Every invited group member must accept before a task can be assigned");
  }

  return group;
};

const notifyIndividualAssignee = async (employeeId, title, isReassignment = false) => {
  const employee = await Employee.findById(employeeId).select("user");
  if (!employee?.user) return;

  try {
    await Notification.create({
      recipient: employee.user,
      type: "task_assigned",
      message: isReassignment
        ? `A task was reassigned to you: ${title}`
        : `A new task was assigned to you: ${title}`,
      link: "/tasks",
    });
  } catch {
    // A task assignment should still succeed if a notification cannot be saved.
  }
};

const notifyAcceptedGroupMembers = async (group, title) => {
  const notifications = acceptedMembers(group).map((member) => ({
    recipient: member.user,
    type: "group_task",
    message: `Your group "${group.name}" was assigned a task: ${title}`,
    link: `/groups/${group._id}`,
  }));

  if (!notifications.length) return;

  try {
    await Notification.insertMany(notifications);
  } catch {
    // Do not undo a valid task because notification delivery failed.
  }
};

const syncGroupTaskStatus = (task) => {
  task.status =
    task.memberProgress.length > 0 &&
    task.memberProgress.every((member) => member.status === "Completed")
      ? "Completed"
      : "Pending";
};

// Handles older group tasks created before memberProgress was introduced.
const ensureMemberProgress = (task, group) => {
  if (!task.memberProgress.length) {
    task.memberProgress = buildMemberProgress(group);
  }
};

// Admin and Manager see every task. Other users see only their individual and
// accepted-group tasks.
router.get("/", auth, async (req, res) => {
  try {
    const filter = canManageTasks(req.user.role)
      ? {}
      : await getEmployeeTaskFilter(req.user.id);

    if (!filter) {
      return res.status(403).json({
        message: "Your account is not linked to an employee profile.",
      });
    }

    const tasks = await populateTask(Task.find(filter).sort({ createdAt: -1 }));
    res.json(tasks);
  } catch {
    res.status(500).json({ message: "Unable to load tasks" });
  }
});

// Only Admins and Managers can create tasks. A group task snapshots every
// member who has accepted the invitation at the time it is assigned.
router.post("/", auth, auth.authorize("Admin", "Manager"), async (req, res) => {
  try {
    const taskData = cleanTaskData(req.body);
    const assignmentType = taskData.assignmentType || "Individual";

    if (!taskData.title || !taskData.description) {
      return res.status(400).json({ message: "Task title and description are required" });
    }

    let group = null;

    if (assignmentType === "Group") {
      if (!taskData.group) return res.status(400).json({ message: "Select a group" });
      group = await validateGroupForTask(taskData.group, req.user);
      taskData.assignmentType = "Group";
      taskData.employee = null;
      taskData.memberProgress = buildMemberProgress(group);
      taskData.status = "Pending";
    } else {
      if (!taskData.employee) return res.status(400).json({ message: "Select an employee" });
      const employee = await Employee.exists({ _id: taskData.employee });
      if (!employee) return res.status(400).json({ message: "Selected employee was not found" });
      taskData.assignmentType = "Individual";
      taskData.group = null;
      taskData.memberProgress = [];
    }

    const task = await Task.create(taskData);

    if (group) {
      group.task = task._id;
      await group.save();
      await notifyAcceptedGroupMembers(group, task.title);
    } else {
      await notifyIndividualAssignee(task.employee, task.title);
    }

    res.status(201).json(await populateTask(Task.findById(task._id)));
  } catch (err) {
    res.status(400).json({ message: err.message || "Unable to create task" });
  }
});

// Only the employee directly assigned to an individual task can change its
// status. Managers/Admins do not get a global status control for it.
router.patch("/:id/status", auth, async (req, res) => {
  try {
    const status = String(req.body.status || "");
    if (!["Pending", "Completed"].includes(status)) {
      return res.status(400).json({ message: "Status must be Pending or Completed" });
    }

    const employee = await getEmployeeProfile(req.user.id);
    if (!employee) {
      return res.status(403).json({ message: "Your account is not linked to an employee profile." });
    }

    const task = await populateTask(
      Task.findOneAndUpdate(
        {
          _id: req.params.id,
          assignmentType: { $ne: "Group" },
          employee: employee._id,
        },
        { $set: { status } },
        { new: true, runValidators: true },
      ),
    );

    if (!task) {
      return res.status(403).json({ message: "Only the assigned employee can update this task" });
    }

    res.json(task);
  } catch {
    res.status(400).json({ message: "Unable to update task status" });
  }
});

// Every accepted group member updates only their own progress. The backend
// derives the parent task status from all member progress records.
router.patch("/:id/progress", auth, async (req, res) => {
  try {
    const status = String(req.body.status || "");
    if (!["Pending", "Completed"].includes(status)) {
      return res.status(400).json({ message: "Status must be Pending or Completed" });
    }

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.assignmentType !== "Group" || !task.group) {
      return res.status(400).json({ message: "This endpoint is only for group tasks" });
    }

    const group = await TaskGroup.findById(task.group);
    if (!group) return res.status(404).json({ message: "Task group not found" });

    const isAcceptedMember = group.members.some(
      (member) =>
        String(member.user) === String(req.user.id) && member.status === "Accepted",
    );

    if (!isAcceptedMember) {
      return res.status(403).json({ message: "Only accepted group members can update progress" });
    }

    ensureMemberProgress(task, group);

    let progress = task.memberProgress.find(
      (member) => String(member.user) === String(req.user.id),
    );

    // A person who accepts after the group task was created joins the task
    // and starts as Pending, so the task cannot complete prematurely.
    if (!progress) {
      const groupMember = group.members.find(
        (member) => String(member.user) === String(req.user.id),
      );
      progress = {
        employee: groupMember.employee,
        user: groupMember.user,
        status: "Pending",
        completedAt: null,
      };
      task.memberProgress.push(progress);
      progress = task.memberProgress[task.memberProgress.length - 1];
    }

    progress.status = status;
    progress.completedAt = status === "Completed" ? new Date() : null;
    syncGroupTaskStatus(task);
    await task.save();

    res.json(await populateTask(Task.findById(task._id)));
  } catch {
    res.status(400).json({ message: "Unable to update group task progress" });
  }
});

// Managers can edit task details. Employees can update only an individual task
// assigned directly to them. Group progress always uses /:id/progress above.
router.put("/:id", auth, async (req, res) => {
  try {
    if (!canManageTasks(req.user.role)) {
      const keys = Object.keys(req.body);
      const statusOnly =
        keys.length === 1 &&
        keys[0] === "status" &&
        ["Pending", "Completed"].includes(req.body.status);

      if (!statusOnly) {
        return res.status(403).json({ message: "You can update only your task status" });
      }

      const employee = await getEmployeeProfile(req.user.id);
      if (!employee) {
        return res.status(403).json({ message: "Your account is not linked to an employee profile." });
      }

      const task = await populateTask(
        Task.findOneAndUpdate(
          {
            _id: req.params.id,
            assignmentType: { $ne: "Group" },
            employee: employee._id,
          },
          { $set: { status: req.body.status } },
          { new: true, runValidators: true },
        ),
      );

      if (!task) {
        const requestedTask = await Task.findById(req.params.id).select("assignmentType");
        if (requestedTask?.assignmentType === "Group") {
          return res.status(400).json({ message: "Update group work from the group task page" });
        }
        return res.status(404).json({ message: "Task not found" });
      }

      return res.json(task);
    }

    const existingTask = await Task.findById(req.params.id);
    if (!existingTask) return res.status(404).json({ message: "Task not found" });

    const taskData = cleanTaskData(req.body);
    const previousAssignment = existingTask.assignmentType || "Individual";
    const assignmentType = taskData.assignmentType || previousAssignment;
    const assignmentChanged = assignmentType !== previousAssignment;
    let newGroup = null;

    if (assignmentType === "Group") {
      const requestedGroupId = taskData.group || existingTask.group;
      if (!requestedGroupId) return res.status(400).json({ message: "Select a group" });

      const groupChanged = String(requestedGroupId) !== String(existingTask.group || "");
      if (groupChanged) {
        newGroup = await validateGroupForTask(requestedGroupId, req.user);
        taskData.memberProgress = buildMemberProgress(newGroup);
        taskData.status = "Pending";
      }

      taskData.assignmentType = "Group";
      taskData.group = requestedGroupId;
      taskData.employee = null;
    } else {
      const employeeId = taskData.employee || existingTask.employee;
      if (!employeeId) return res.status(400).json({ message: "Select an employee" });

      taskData.assignmentType = "Individual";
      taskData.employee = employeeId;
      taskData.group = null;
      taskData.memberProgress = [];
    }

    if (assignmentChanged) taskData.status = "Pending";

    const oldGroupId = existingTask.group;
    const changedIndividual =
      assignmentType === "Individual" &&
      taskData.employee &&
      String(taskData.employee) !== String(existingTask.employee || "");

    const task = await populateTask(
      Task.findByIdAndUpdate(
        req.params.id,
        { $set: taskData },
        { new: true, runValidators: true },
      ),
    );

    if (oldGroupId && String(oldGroupId) !== String(taskData.group || "")) {
      await TaskGroup.findByIdAndUpdate(oldGroupId, { $set: { task: null } });
    }

    if (newGroup) {
      newGroup.task = task._id;
      await newGroup.save();
      await notifyAcceptedGroupMembers(newGroup, task.title);
    }

    if (changedIndividual) await notifyIndividualAssignee(task.employee._id, task.title, true);

    res.json(task);
  } catch (err) {
    res.status(400).json({ message: err.message || "Unable to update task" });
  }
});

router.delete("/:id", auth, auth.authorize("Admin", "Manager"), async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.group) await TaskGroup.findByIdAndUpdate(task.group, { $set: { task: null } });
    res.json({ message: "Task deleted successfully" });
  } catch {
    res.status(500).json({ message: "Unable to delete task" });
  }
});

module.exports = router;
