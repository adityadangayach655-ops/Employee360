const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      sparse: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true, default: "" },
    // Job title, for example "Frontend Developer".
    role: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    // Access position used for ordering the workforce directory.
    accessRole: {
      type: String,
      enum: ["Employee", "Manager", "HR", "Admin"],
      default: "Employee",
      index: true,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive", "On Leave"],
      default: "Active",
    },
    joiningDate: { type: Date, default: Date.now },
    profileImage: { type: String, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Employee", employeeSchema);
