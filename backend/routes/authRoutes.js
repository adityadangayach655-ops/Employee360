const express = require("express");
const auth = require("../middleware/auth");
const {
  approveUser,
  getProfile,
  getUsers,
  login,
  register,
  rejectUser,
  updateProfile,
  updateUserRole,
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);

router.get("/me", auth, getProfile);
router.patch("/me", auth, updateProfile);

router.get("/users", auth, auth.authorize("Admin"), getUsers);
router.patch("/users/:id/approve", auth, auth.authorize("Admin"), approveUser);
router.patch("/users/:id/reject", auth, auth.authorize("Admin"), rejectUser);
router.patch("/users/:id/role", auth, auth.authorize("Admin"), updateUserRole);

module.exports = router;
