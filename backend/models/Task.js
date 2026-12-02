const mongoose = require("mongoose");

const memberProgressSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["Pending", "Completed"],
      default: "Pending",
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

const taskSchema = new mongoose.Schema(
  {
    assignmentType: {
      type: String,
      enum: ["Individual", "Group"],
      default: "Individual",
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required() {
        return this.assignmentType !== "Group";
      },
    },
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TaskGroup",
      required() {
        return this.assignmentType === "Group";
      },
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["Pending", "Completed"],
      default: "Pending",
    },
    // For a group task, this records each accepted member's own progress.
    // The parent task is completed only when every member has completed work.
    memberProgress: {
      type: [memberProgressSchema],
      default: [],
    },
    // Optional so existing tasks remain valid. New tasks can include a deadline.
    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Task", taskSchema);
