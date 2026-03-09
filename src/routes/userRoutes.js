const express = require('express');
const router = express.Router();

const protect = require('../middlewares/authMiddleware');
const isAdmin = require('../middlewares/adminMiddleware');
const { createWorker ,getWorkers ,deleteWorker,toggleWorkerStatus} = require('../controllers/userController');

// Admin only
router.post('/workers', protect, isAdmin, createWorker);
router.get('/workers', protect, isAdmin, getWorkers);
router.delete("/workers/:id", protect, isAdmin, deleteWorker);
router.put("/workers/:id/toggle", protect, isAdmin, toggleWorkerStatus);
module.exports = router;
