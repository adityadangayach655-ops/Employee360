const User = require("../models/User");
const Employee = require("../models/Employee");
const Notification = require("../models/Notification");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s])\S{8,}$/;
const requestedRoles = ["Employee", "Manager", "HR"];
const roles = ["Employee", "Manager", "HR", "Admin"];

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  requestedRole: user.requestedRole || "Employee",
  accountStatus: user.accountStatus || "Active",
  phone: user.phone || "",
  profileImage: user.profileImage || "",
});

// Every registered account receives an employee profile.  If an Admin had
// already created the profile manually, preserve its job title/department and
// simply link it to the account.
const ensureEmployeeProfile = async (user) => {
  const employee = await Employee.findOne({ email: user.email });

  if (employee) {
    if (!employee.user || String(employee.user) === String(user._id)) {
      employee.user = user._id;
      employee.accessRole = user.role || "Employee";
      await employee.save();
    }
    return employee;
  }

  return Employee.create({
    name: user.name,
    email: user.email,
    user: user._id,
    role: "Employee",
    department: "Unassigned",
    accessRole: user.role || "Employee",
  });
};

const notifyAdminsAboutRoleRequest = async (user) => {
  try {
    const admins = await User.find({
      role: "Admin",
      $or: [{ accountStatus: "Active" }, { accountStatus: { $exists: false } }],
    }).select("_id");

    if (!admins.length) return;

    await Notification.insertMany(
      admins.map((admin) => ({
        recipient: admin._id,
        type: "role_request",
        message: `${user.name} requested ${user.requestedRole} access.`,
        link: "/employees?tab=access",
      })),
    );
  } catch (err) {
    console.error("Role-request notification failed:", err.message);
  }
};

const notifyUser = async (user, message) => {
  try {
    await Notification.create({
      recipient: user._id,
      type: "role_request",
      message,
      link: "/profile",
    });
  } catch (err) {
    console.error("Role notification failed:", err.message);
  }
};

exports.register = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const requestedRole = String(req.body.requestedRole || "Employee").trim();

    if (name.length < 2) {
      return res.status(400).json({ message: "Name must be at least 2 characters" });
    }
    if (!emailPattern.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }
    if (!passwordPattern.test(password)) {
      return res.status(400).json({
        message: "Password must have at least 8 characters, including uppercase, lowercase, number, and special character",
      });
    }
    if (!requestedRoles.includes(requestedRole)) {
      return res.status(400).json({ message: "Select a valid account type" });
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ message: "An account with this email already exists" });
    }

    // An Admin can prepare an employee profile with Manager/HR access before
    // the person registers. That profile is the Admin's approval.
    const preparedProfile = await Employee.findOne({ email }).select("accessRole");
    const preApprovedRole = ["Manager", "HR"].includes(preparedProfile?.accessRole)
      ? preparedProfile.accessRole
      : null;
    const effectiveRequestedRole = preApprovedRole || requestedRole;
    const isApprovalRequired = !preApprovedRole && (requestedRole === "Manager" || requestedRole === "HR");

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      // Public registration cannot create privileged access. A pre-created
      // profile is an exception because an Admin already selected that role.
      role: preApprovedRole || "Employee",
      requestedRole: effectiveRequestedRole,
      accountStatus: isApprovalRequired ? "Pending" : "Active",
    });

    await ensureEmployeeProfile(user);

    if (isApprovalRequired) {
      await notifyAdminsAboutRoleRequest(user);
    }

    res.status(201).json({
      message: isApprovalRequired
        ? `Your ${requestedRole} account request was sent to an Admin for approval.`
        : "Account created successfully. You can now log in.",
      user: publicUser(user),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: "An account with this email already exists" });
    }
    res.status(500).json({ message: "Something went wrong while creating the user" });
  }
};

exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const accountStatus = user.accountStatus || "Active";

    if (accountStatus === "Pending") {
      return res.status(403).json({
        message: `Your ${user.requestedRole} account request is waiting for Admin approval.`,
      });
    }
    if (accountStatus === "Rejected") {
      return res.status(403).json({
        message: "Your account request was not approved. Please contact an Admin.",
      });
    }
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT secret is not configured");
    }

    await ensureEmployeeProfile(user);

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    res.json({ token, user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: "Something went wrong while logging in" });
  }
};

exports.getProfile = async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ user: publicUser(user) });
};

exports.updateProfile = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const phone = String(req.body.phone || "").trim();
    const profileImage = String(req.body.profileImage || "").trim();

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ message: "Name must be between 2 and 60 characters" });
    }
    const isRemoteImage = /^https?:\/\//i.test(profileImage);
    const isUploadedImage = /^data:image\/(png|jpeg|webp);base64,/i.test(profileImage);

    if (profileImage && !isRemoteImage && !isUploadedImage) {
      return res.status(400).json({ message: "Please choose a valid profile image" });
    }
    if (isUploadedImage && profileImage.length > 1400000) {
      return res.status(400).json({ message: "Profile image must be smaller than 1 MB" });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { name, phone, profileImage } },
      { new: true, runValidators: true },
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    // Keep an already-linked employee profile in sync.
    await Employee.findOneAndUpdate(
      { user: user._id },
      { $set: { name, phone, profileImage } },
    );

    res.json({ message: "Profile updated successfully", user: publicUser(user) });
  } catch (err) {
    res.status(400).json({ message: "Unable to update profile" });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("name email role requestedRole accountStatus phone profileImage createdAt")
      .sort({ createdAt: -1 });
    res.json({ users: users.map(publicUser) });
  } catch (err) {
    res.status(500).json({ message: "Unable to load users" });
  }
};

exports.approveUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.accountStatus !== "Pending" || !["Manager", "HR"].includes(user.requestedRole)) {
      return res.status(400).json({ message: "This account does not need approval" });
    }

    user.role = user.requestedRole;
    user.accountStatus = "Active";
    await user.save();
    await Employee.findOneAndUpdate(
      { user: user._id },
      { $set: { accessRole: user.role } },
    );
    await notifyUser(user, `Your ${user.role} account request was approved.`);

    res.json({ message: "Account approved", user: publicUser(user) });
  } catch (err) {
    res.status(400).json({ message: "Unable to approve account" });
  }
};

exports.rejectUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.accountStatus !== "Pending") {
      return res.status(400).json({ message: "Only pending accounts can be rejected" });
    }

    user.accountStatus = "Rejected";
    await user.save();
    await notifyUser(user, `Your ${user.requestedRole} account request was not approved.`);

    res.json({ message: "Account request rejected", user: publicUser(user) });
  } catch (err) {
    res.status(400).json({ message: "Unable to reject account" });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const role = String(req.body.role || "").trim();
    if (!roles.includes(role)) {
      return res.status(400).json({ message: "Select a valid role" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (String(user._id) === String(req.user.id)) {
      return res.status(400).json({ message: "You cannot change your own role" });
    }
    if (user.accountStatus && user.accountStatus !== "Active") {
      return res.status(400).json({ message: "Approve the account before changing its role" });
    }

    if (user.role === "Admin" && role !== "Admin") {
      const adminCount = await User.countDocuments({
        role: "Admin",
        $or: [{ accountStatus: "Active" }, { accountStatus: { $exists: false } }],
      });
      if (adminCount <= 1) {
        return res.status(400).json({ message: "At least one active Admin is required" });
      }
    }

    user.role = role;
    user.requestedRole = role === "Admin" ? "Employee" : role;
    await user.save();
    await Employee.findOneAndUpdate(
      { user: user._id },
      { $set: { accessRole: user.role } },
    );
    await notifyUser(user, `Your account role was changed to ${role}.`);

    res.json({ message: "Role updated", user: publicUser(user) });
  } catch (err) {
    res.status(400).json({ message: "Unable to update role" });
  }
};
