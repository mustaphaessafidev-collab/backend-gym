const express = require("express");
const router = express.Router();

const protect = require("../middlewares/authMiddleware");
const isAdmin = require("../middlewares/adminMiddleware");
const isStaff = require("../middlewares/staffMiddleware");

const {
  getDashboardStats,
  getIncomeByGender,
  getAttendanceStats,
  getMonthlyReport,
  getRevenueStats,
  generateMonthlyReportPDF,
  getWorkerDashboardStats,
} = require("../controllers/dashboardController");

// 🔒 جميع هاد routes غير للـ ADMIN

// 📊 إحصائيات عامة
// clients / subscriptions / workers
router.get("/stats", protect, isAdmin, getDashboardStats);

// 💰 الدخل حسب الجنس (ذكور / إناث)
router.get("/income-by-gender", protect, isAdmin, getIncomeByGender);

// 💰 إحصائيات الإيرادات (اليوم، هذا الشهر، هذه السنة)
router.get("/revenue", protect, isAdmin, getRevenueStats);

// 🏋️‍♂️ إحصائيات الدخول للصال (attendance)
router.get("/attendance", protect, isAdmin, getAttendanceStats);

// 📄 تقرير شهري (JSON)
router.get("/monthly-report", protect, isAdmin, getMonthlyReport);

// 📄 تقرير شهري (PDF)
router.get("/monthly-report/pdf", protect, isAdmin, generateMonthlyReportPDF);

// 👷 Worker Dashboard Stats (No financial data)
router.get("/worker/stats", protect, isStaff, getWorkerDashboardStats);

module.exports = router;
