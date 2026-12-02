const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    status: {
      type: String,
      enum: ["Pending", "Accepted", "Declined"],
      default: "Pending",
    },
    respondedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

const taskGroupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      default: null,
    },
    members: {
      type: [memberSchema],
      validate: {
        validator: (members) => members.length > 0,
        message: "A group needs at least one invited employee",
      },
    },
  },
  { timestamps: true },
);

taskGroupSchema.index({ "members.user": 1, createdAt: -1 });

module.exports = mongoose.model("TaskGroup", taskGroupSchema);
