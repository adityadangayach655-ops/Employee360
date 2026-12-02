const express = require("express");
const Employee = require("../models/Employee");
const User = require("../models/User");
const auth = require("../middleware/auth");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const roleRank = {
  Admin: 0,
  Manager: 1,
  HR: 2,
  Employee: 3,
};

const assignableAccessRoles = ["Employee", "Manager", "HR"];

const cleanEmployeeData = (body) => ({
  name: String(body.name || "").trim(),
  email: String(body.email || "").trim().toLowerCase(),
  role: String(body.role || "").trim(),
  department: String(body.department || "").trim(),
  accessRole: String(body.accessRole || "Employee").trim(),
});

const validateEmployee = (data) => {
  if (!data.name || !data.email || !data.role || !data.department) {
    return "Name, email, job role, and department are required";
  }
  if (!emailPattern.test(data.email)) return "Enter a valid email address";
  if (!assignableAccessRoles.includes(data.accessRole)) {
    return "Access role must be Employee, Manager, or HR";
  }
  return "";
};

// HR and Admin can view the workforce directory. The role rank guarantees the
// requested position order: Admin, Manager, HR, then Employee.
router.get("/", auth, auth.authorize("Admin", "HR", "Manager"), async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = String(req.query.search || "").trim();
    const department = String(req.query.department || "All");
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { role: { $regex: search, $options: "i" } },
      ];
    }
    if (department && department !== "All") query.department = department;

    const [total, employees] = await Promise.all([
      Employee.countDocuments(query),
      Employee.aggregate([
        { $match: query },
        {
          $addFields: {
            roleRank: {
              $switch: {
                branches: Object.entries(roleRank).map(([role, rank]) => ({
                  case: { $eq: [{ $ifNull: ["$accessRole", "Employee"] }, role] },
                  then: rank,
                })),
                default: 3,
              },
            },
          },
        },
        { $sort: { roleRank: 1, name: 1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ]),
    ]);

    res.json({
      employees,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    res.status(500).json({ message: "Unable to load employees" });
  }
});

// HR and Admin can add an employee profile even if that person has not signed up.
router.post("/", auth, auth.authorize("Admin", "HR"), async (req, res) => {
  try {
    const data = cleanEmployeeData(req.body);
    const error = validateEmployee(data);
    if (error) return res.status(400).json({ message: error });

    const exists = await Employee.findOne({ email: data.email });
    if (exists) return res.status(400).json({ message: "An employee with this email already exists" });

    if (data.accessRole !== "Employee" && req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only an Admin can pre-approve Manager or HR access" });
    }

    const user = await User.findOne({ email: data.email }).select("_id role");
    const employee = await Employee.create({
      ...data,
      user: user?._id,
      accessRole: ["Manager", "HR"].includes(user?.role) ? user.role : data.accessRole,
    });

    res.status(201).json(employee);
  } catch (err) {
    res.status(400).json({ message: "Unable to add employee" });
  }
});

router.put("/:id", auth, auth.authorize("Admin", "HR"), async (req, res) => {
  try {
    const data = cleanEmployeeData(req.body);
    const error = validateEmployee(data);
    if (error) return res.status(400).json({ message: error });

    const duplicate = await Employee.findOne({ email: data.email, _id: { $ne: req.params.id } });
    if (duplicate) return res.status(400).json({ message: "An employee with this email already exists" });

    // Access roles are changed through the Access requests tab so the linked
    // account and employee profile always stay in sync.
    delete data.accessRole;

    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true, runValidators: true },
    );
    if (!employee) return res.status(404).json({ message: "Employee not found" });

    res.json(employee);
  } catch (err) {
    res.status(400).json({ message: "Unable to update employee" });
  }
});

router.delete("/:id", auth, auth.authorize("Admin", "HR"), async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) return res.status(404).json({ message: "Employee not found" });

    // An employee directory entry and a User account represent the same
    // person. Find the account by its direct link first, then use the unique
    // email as a safe fallback for older employee records.
    let linkedUser = employee.user
      ? await User.findById(employee.user)
      : null;

    if (!linkedUser) {
      linkedUser = await User.findOne({ email: employee.email });
    }

    if (linkedUser && String(linkedUser._id) === String(req.user.id)) {
      return res.status(400).json({
        message: "You cannot delete your own employee record from this screen",
      });
    }

    // Keep at least one active administrator able to access the portal.
    if (linkedUser?.role === "Admin") {
      if (req.user.role !== "Admin") {
        return res.status(403).json({
          message: "Only an Admin can delete another Admin account",
        });
      }

      const activeAdminCount = await User.countDocuments({
        role: "Admin",
        accountStatus: "Active",
      });

      if (activeAdminCount <= 1) {
        return res.status(400).json({
          message: "The last active Admin account cannot be deleted",
        });
      }
    }

    await employee.deleteOne();

    if (linkedUser) {
      await linkedUser.deleteOne();
    }

    res.json({
      message: linkedUser
        ? "Employee and linked account access deleted successfully"
        : "Employee deleted successfully",
    });
  } catch (err) {
    res.status(500).json({ message: "Unable to delete employee" });
  }
});

module.exports = router;
