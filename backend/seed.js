require("dotenv").config();

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const User = require("./models/User");
const Employee = require("./models/Employee");
const Task = require("./models/Task");
const TaskGroup = require("./models/TaskGroup");
const Leave = require("./models/Leave");

const password = "Demo@123";

async function getOrCreateUser({ name, email, role }) {
  let user = await User.findOne({ email });

  if (!user) {
    user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role,
      requestedRole: role === "Admin" ? "Employee" : role,
      accountStatus: "Active",
    });
  }

  return user;
}

async function getOrCreateEmployee({ user, name, email, role, department, accessRole }) {
  return Employee.findOneAndUpdate(
    { email },
    {
      $set: {
        user: user._id,
        name,
        role,
        department,
        accessRole,
        status: "Active",
      },
      $setOnInsert: { email },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
}

async function seed() {
  await connectDB();

  const adminUser = await getOrCreateUser({
    name: "Demo Admin",
    email: "admin@employee360.demo",
    role: "Admin",
  });
  const hrUser = await getOrCreateUser({
    name: "Priya Sharma",
    email: "hr@employee360.demo",
    role: "HR",
  });
  const managerUser = await getOrCreateUser({
    name: "Rahul Mehta",
    email: "manager@employee360.demo",
    role: "Manager",
  });
  const aaravUser = await getOrCreateUser({
    name: "Aarav Singh",
    email: "aarav@employee360.demo",
    role: "Employee",
  });
  const nehaUser = await getOrCreateUser({
    name: "Neha Verma",
    email: "neha@employee360.demo",
    role: "Employee",
  });

  const admin = await getOrCreateEmployee({ user: adminUser, name: adminUser.name, email: adminUser.email, role: "System Administrator", department: "Management", accessRole: "Admin" });
  const hr = await getOrCreateEmployee({ user: hrUser, name: hrUser.name, email: hrUser.email, role: "HR Executive", department: "Human Resources", accessRole: "HR" });
  const manager = await getOrCreateEmployee({ user: managerUser, name: managerUser.name, email: managerUser.email, role: "Engineering Manager", department: "Engineering", accessRole: "Manager" });
  const aarav = await getOrCreateEmployee({ user: aaravUser, name: aaravUser.name, email: aaravUser.email, role: "Frontend Developer", department: "Engineering", accessRole: "Employee" });
  const neha = await getOrCreateEmployee({ user: nehaUser, name: nehaUser.name, email: nehaUser.email, role: "Backend Developer", department: "Engineering", accessRole: "Employee" });

  const today = new Date();
  const inDays = (days) => new Date(today.getTime() + days * 24 * 60 * 60 * 1000);

  await Task.findOneAndUpdate(
    { title: "Create employee dashboard", employee: aarav._id },
    {
      $set: {
        assignmentType: "Individual",
        employee: aarav._id,
        group: null,
        title: "Create employee dashboard",
        description: "Build the responsive dashboard cards and task summary section.",
        priority: "High",
        status: "Pending",
        dueDate: inDays(3),
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  await Task.findOneAndUpdate(
    { title: "Prepare onboarding checklist", employee: neha._id },
    {
      $set: {
        assignmentType: "Individual",
        employee: neha._id,
        group: null,
        title: "Prepare onboarding checklist",
        description: "Create a checklist for newly joining employees.",
        priority: "Medium",
        status: "Completed",
        dueDate: inDays(-2),
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  let group = await TaskGroup.findOne({ name: "Portal Improvement Team", createdBy: managerUser._id });
  if (!group) {
    group = await TaskGroup.create({
      name: "Portal Improvement Team",
      createdBy: managerUser._id,
      members: [
        { employee: aarav._id, user: aaravUser._id, status: "Accepted", respondedAt: today },
        { employee: neha._id, user: nehaUser._id, status: "Accepted", respondedAt: today },
      ],
    });
  }

  const groupTask = await Task.findOneAndUpdate(
    { title: "Improve task-management experience", group: group._id },
    {
      $set: {
        assignmentType: "Group",
        group: group._id,
        employee: null,
        title: "Improve task-management experience",
        description: "Review the task page and improve the group-work workflow.",
        priority: "High",
        status: "Pending",
        dueDate: inDays(7),
        memberProgress: [
          { employee: aarav._id, user: aaravUser._id, status: "Pending", completedAt: null },
          { employee: neha._id, user: nehaUser._id, status: "Completed", completedAt: today },
        ],
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  if (!group.task || String(group.task) !== String(groupTask._id)) {
    group.task = groupTask._id;
    await group.save();
  }

  await Leave.findOneAndUpdate(
    { user: aaravUser._id, reason: "Family function" },
    { $set: { employee: aarav.name, user: aaravUser._id, reason: "Family function", leaveType: "Casual", startDate: inDays(5), endDate: inDays(6), totalDays: 2, status: "Pending", appliedDate: today, approvedDate: null } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  await Leave.findOneAndUpdate(
    { user: nehaUser._id, reason: "Medical appointment" },
    { $set: { employee: neha.name, user: nehaUser._id, reason: "Medical appointment", leaveType: "Sick", startDate: inDays(-4), endDate: inDays(-4), totalDays: 1, status: "Approved", appliedDate: inDays(-8), approvedDate: inDays(-7) } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  console.log("Demo data added successfully.");
  console.log("Demo account password for all users:", password);
  console.log("Admin login:", adminUser.email);
  console.log("HR login:", hrUser.email);
  console.log("Manager login:", managerUser.email);
  console.log("Employee login:", aaravUser.email, "or", nehaUser.email);
  console.log("Employee profiles created:", admin._id, hr._id, manager._id, aarav._id, neha._id);
}

seed()
  .catch((error) => {
    console.error("Unable to seed demo data:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
