const express = require('express');
const router = express.Router();

const protect = require('../middlewares/authMiddleware');
const { checkIn } = require('../controllers/attendanceController');

// Admin + Worker
router.post('/check-in', protect, checkIn);

module.exports = router;
