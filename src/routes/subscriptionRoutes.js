const express = require("express");
const router = express.Router();

const protect = require("../middlewares/authMiddleware");
const isAdmin = require("../middlewares/adminMiddleware");
const isStaff = require("../middlewares/staffMiddleware");

const {
  createSubscription,
  renewSubscription,
  useSession,
  getSubscriptions,
  deleteSubscription,
} = require("../controllers/subscriptionController");

// ✅ Admin + Worker (VIEW)
router.get("/", protect, getSubscriptions);

// ✅ Admin + Worker (CREATE & RENEW)
router.post("/", protect, isStaff, createSubscription);
router.put("/:id/renew", protect, isStaff, renewSubscription);

// ❌ Admin فقط (DELETE)
router.delete("/:id", protect, isAdmin, deleteSubscription);

// ✅ Worker + Admin (Check-in)
router.post("/:clientId/use-session", protect, useSession);

module.exports = router;
