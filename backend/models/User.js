const mongoose = require("mongoose");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [60, "Name cannot exceed 60 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      match: [emailPattern, "Enter a valid email address"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
    },
    role: {
      type: String,
      enum: ["Employee", "Manager", "HR", "Admin"],
      trim: true,
      default: "Employee",
    },
    // HR and Manager are requests until an Admin approves them.
    requestedRole: {
      type: String,
      enum: ["Employee", "Manager", "HR"],
      default: "Employee",
    },
    accountStatus: {
      type: String,
      enum: ["Active", "Pending", "Rejected"],
      default: "Active",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    profileImage: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("User", userSchema);
