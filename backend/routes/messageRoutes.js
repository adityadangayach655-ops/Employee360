const express = require("express");
const mongoose = require("mongoose");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const User = require("../models/User");
const auth = require("../middleware/auth");

const router = express.Router();
const visibleUserFields = "name email role profileImage";

const activeUserFilter = {
  accountStatus: { $nin: ["Pending", "Rejected"] },
};

// Everyone can message any active user in the company.
router.get("/contacts", auth, async (req, res) => {
  try {
    const [contacts, unreadRows] = await Promise.all([
      User.find({
        ...activeUserFilter,
        _id: { $ne: req.user.id },
      })
        .select(visibleUserFields)
        .sort({ name: 1 }),
      Message.aggregate([
        { $match: { recipient: new mongoose.Types.ObjectId(req.user.id), readAt: null } },
        { $group: { _id: "$sender", unreadCount: { $sum: 1 } } },
      ]),
    ]);

    const unreadBySender = new Map(
      unreadRows.map((row) => [String(row._id), row.unreadCount]),
    );

    res.json(contacts.map((contact) => ({
      ...contact.toObject(),
      unreadCount: unreadBySender.get(String(contact._id)) || 0,
    })));
  } catch {
    res.status(500).json({ message: "Unable to load message contacts" });
  }
});

// Reads one private conversation. Mark messages sent to the current user as read.
router.get("/with/:userId", auth, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId) || String(userId) === String(req.user.id)) {
      return res.status(400).json({ message: "Select another employee to message" });
    }

    const contact = await User.findOne({
      ...activeUserFilter,
      _id: userId,
    }).select(visibleUserFields);

    if (!contact) return res.status(404).json({ message: "Message contact not found" });

    await Message.updateMany(
      { sender: userId, recipient: req.user.id, readAt: null },
      { $set: { readAt: new Date() } },
    );

    const newestFirst = await Message.find({
      $or: [
        { sender: req.user.id, recipient: userId },
        { sender: userId, recipient: req.user.id },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(150)
      .populate("sender", "name")
      .populate("recipient", "name");

    res.json({
      contact,
      messages: newestFirst.reverse(),
    });
  } catch {
    res.status(500).json({ message: "Unable to load this conversation" });
  }
});

router.post("/", auth, async (req, res) => {
  try {
    const recipientId = String(req.body.recipient || "");
    const text = String(req.body.text || "").trim();

    if (!mongoose.isValidObjectId(recipientId) || recipientId === String(req.user.id)) {
      return res.status(400).json({ message: "Select another employee to message" });
    }

    if (!text) return res.status(400).json({ message: "A message cannot be empty" });
    if (text.length > 2000) {
      return res.status(400).json({ message: "A message cannot exceed 2,000 characters" });
    }

    const recipient = await User.findOne({
      ...activeUserFilter,
      _id: recipientId,
    }).select("_id");

    if (!recipient) return res.status(404).json({ message: "Message contact not found" });

    const message = await Message.create({
      sender: req.user.id,
      recipient: recipientId,
      text,
    });

    const sender = await User.findById(req.user.id).select("name");

    try {
      await Notification.create({
        recipient: recipientId,
        type: "direct_message",
        message: `${sender?.name || "A colleague"} sent you a message`,
        link: `/messages?with=${req.user.id}`,
      });
    } catch {
      // Do not reject a valid message if notification creation fails.
    }

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name")
      .populate("recipient", "name");

    res.status(201).json(populatedMessage);
  } catch {
    res.status(500).json({ message: "Unable to send message" });
  }
});

module.exports = router;
