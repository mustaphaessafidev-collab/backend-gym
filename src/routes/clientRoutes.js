const express = require("express");
const router = express.Router();

const protect = require("../middlewares/authMiddleware");
const isAdmin = require("../middlewares/adminMiddleware");
const isStaff = require("../middlewares/staffMiddleware");

const {
  createClient,
  getClients,
  getClientById,
  updateClient,
  deleteClient,
} = require("../controllers/clientController");

// Admin + Worker (CREATE, READ, UPDATE)
router.post("/", protect, isStaff, createClient);
router.get("/", protect, isStaff, getClients);
router.get("/:id", protect, isStaff, getClientById);
router.put("/:id", protect, isStaff, updateClient);

// ❌ Only admin can delete clients
router.delete("/:id", protect, isAdmin, deleteClient);

module.exports = router;
