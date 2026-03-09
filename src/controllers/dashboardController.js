const Client = require("../models/Client");
const Subscription = require("../models/Subscription");
const User = require("../models/User");
const Payment = require("../models/Payment");
const Attendance = require("../models/Attendance");

// PDF Generation (using pdfkit - needs to be installed: npm install pdfkit)
let PDFDocument;
try {
  PDFDocument = require("pdfkit");
} catch (err) {
  console.warn("PDFKit not installed. PDF generation will not work.");
}

// 📊 Comprehensive Dashboard Stats
exports.getDashboardStats = async (req, res) => {
  try {
    // Basic counts
    const totalClients = await Client.countDocuments();
    const activeSubscriptions = await Subscription.countDocuments({ status: "active" });
    const workers = await User.countDocuments({ role: "worker" });

    // Active clients (clients with active subscriptions)
    const activeClients = await Subscription.distinct("clientId", { status: "active" });
    const activeClientsCount = activeClients.length;

    // Gender breakdown of active clients
    const genderBreakdown = await Client.aggregate([
      {
        $match: {
          _id: { $in: activeClients }
        }
      },
      {
        $group: {
          _id: "$gender",
          count: { $sum: 1 }
        }
      }
    ]);

    const maleClients = genderBreakdown.find(g => g._id === "male")?.count || 0;
    const femaleClients = genderBreakdown.find(g => g._id === "female")?.count || 0;

    // Subscription type breakdown
    const subscriptionTypeBreakdown = await Subscription.aggregate([
      {
        $match: { status: "active" }
      },
      {
        $group: {
          _id: "$type",
          count: { $sum: 1 }
        }
      }
    ]);

    const dailySubscriptions = subscriptionTypeBreakdown.find(s => s._id === "daily")?.count || 0;
    const monthlySubscriptions = subscriptionTypeBreakdown.find(s => s._id === "monthly")?.count || 0;
    const weeklySubscriptions = subscriptionTypeBreakdown.find(s => s._id === "weekly")?.count || 0;

    res.json({
      totalClients,
      activeClients: activeClientsCount,
      activeSubscriptions,
      workers,
      genderBreakdown: {
        male: maleClients,
        female: femaleClients
      },
      subscriptionTypeBreakdown: {
        daily: dailySubscriptions,
        weekly: weeklySubscriptions,
        monthly: monthlySubscriptions
      }
    });
  } catch (err) {
    console.error("Dashboard stats error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// 💰 Income by Gender (kept for backward compatibility)
exports.getIncomeByGender = async (req, res) => {
  try {
    const data = await Payment.aggregate([
      {
        $lookup: {
          from: "clients",
          localField: "clientId",
          foreignField: "_id",
          as: "client",
        },
      },
      { $unwind: "$client" },
      {
        $group: {
          _id: "$client.gender",
          total: { $sum: "$amount" },
        },
      },
    ]);

    res.json(data);
  } catch (err) {
    console.error("Income by gender error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
// 💰 Revenue Statistics
exports.getRevenueStats = async (req, res) => {
  try {
    const now = new Date();
    
    // Today
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    // This month
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // This year
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const yearEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);

    // Today's revenue (subscription payments only)
    const todayRevenue = await Payment.aggregate([
      {
        $match: {
          paymentDate: { $gte: todayStart, $lte: todayEnd }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" }
        }
      }
    ]);

    // This month's revenue
    const monthRevenue = await Payment.aggregate([
      {
        $match: {
          paymentDate: { $gte: monthStart, $lte: monthEnd }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" }
        }
      }
    ]);

    // This year's revenue
    const yearRevenue = await Payment.aggregate([
      {
        $match: {
          paymentDate: { $gte: yearStart, $lte: yearEnd }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" }
        }
      }
    ]);

    res.json({
      today: todayRevenue[0]?.total || 0,
      thisMonth: monthRevenue[0]?.total || 0,
      thisYear: yearRevenue[0]?.total || 0,
      // All payments are subscription payments based on the Payment model
      subscriptionPayments: {
        today: todayRevenue[0]?.total || 0,
        thisMonth: monthRevenue[0]?.total || 0,
        thisYear: yearRevenue[0]?.total || 0
      },
      additionalPayments: {
        today: 0,
        thisMonth: 0,
        thisYear: 0
      }
    });
  } catch (err) {
    console.error("Revenue stats error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// 🏋️ Attendance/Check-in Statistics
exports.getAttendanceStats = async (req, res) => {
  try {
    const now = new Date();
    
    // Today
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    // This month
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // Check-ins today
    const checkInsToday = await Attendance.countDocuments({
      date: { $gte: todayStart, $lte: todayEnd }
    });

    // Check-ins this month
    const checkInsThisMonth = await Attendance.countDocuments({
      date: { $gte: monthStart, $lte: monthEnd }
    });

    // Total attendance
    const totalAttendance = await Attendance.countDocuments();

    // Per client breakdown
    const perClient = await Attendance.aggregate([
      {
        $group: {
          _id: "$clientId",
          total: { $sum: 1 }
        }
      }
    ]);

    res.json({
      today: checkInsToday,
      thisMonth: checkInsThisMonth,
      total: totalAttendance,
      perClient
    });
  } catch (err) {
    console.error("Attendance stats error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// 📄 Monthly Report
exports.getMonthlyReport = async (req, res) => {
  try {
    const { month, year } = req.query;
    const now = new Date();
    
    const reportMonth = month ? parseInt(month) - 1 : now.getMonth();
    const reportYear = year ? parseInt(year) : now.getFullYear();
    
    const start = new Date(reportYear, reportMonth, 1);
    const end = new Date(reportYear, reportMonth + 1, 0, 23, 59, 59, 999);

    // Total clients for the month (clients with active subscriptions during this month)
    const clientsInMonth = await Subscription.distinct("clientId", {
      $or: [
        { startDate: { $lte: end }, endDate: { $gte: start } }
      ]
    });
    const clientsCount = clientsInMonth.length;

    // Total revenue for the month
    const income = await Payment.aggregate([
      {
        $match: {
          paymentDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" }
        }
      }
    ]);

    // Total check-ins for the month
    const attendance = await Attendance.countDocuments({
      date: { $gte: start, $lte: end }
    });

    // Average check-ins per client
    const averageCheckInsPerClient = clientsCount > 0 ? (attendance / clientsCount).toFixed(2) : 0;

    res.json({
      month: start.toLocaleString("default", { month: "long" }),
      year: reportYear,
      clientsCount,
      totalIncome: income[0]?.total || 0,
      totalCheckIns: attendance,
      averageCheckInsPerClient: parseFloat(averageCheckInsPerClient)
    });
  } catch (err) {
    console.error("Monthly report error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// 📄 Generate Monthly Report PDF (Professional Multi-page Report)
exports.generateMonthlyReportPDF = async (req, res) => {
  try {
    if (!PDFDocument) {
      return res.status(500).json({ 
        message: "PDF generation not available. Please install pdfkit: npm install pdfkit" 
      });
    }

    const { month, year } = req.query;
    const now = new Date();
    
    const reportMonth = month ? parseInt(month) - 1 : now.getMonth();
    const reportYear = year ? parseInt(year) : now.getFullYear();
    
    const start = new Date(reportYear, reportMonth, 1);
    const end = new Date(reportYear, reportMonth + 1, 0, 23, 59, 59, 999);

    // Calculate date ranges
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    // Calculate week start (Monday of current week)
    const weekStart = new Date(now);
    const dayOfWeek = now.getDay();
    const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(now);
    weekEnd.setHours(23, 59, 59, 999);

    // Helper: Calculate weeks in month
    const getWeeksInMonth = () => {
      const firstDay = new Date(reportYear, reportMonth, 1);
      const lastDay = new Date(reportYear, reportMonth + 1, 0);
      const weeks = [];
      let currentDate = new Date(firstDay);
      let weekNum = 1;
      
      while (currentDate <= lastDay) {
        const dayOfWeek = currentDate.getDay();
        const diff = currentDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        const weekStart = new Date(reportYear, reportMonth, diff);
        
        if (weekStart < firstDay) {
          weekStart.setTime(firstDay.getTime());
        }
        
        const weekEndDate = new Date(weekStart);
        weekEndDate.setDate(weekEndDate.getDate() + 6);
        if (weekEndDate > lastDay) {
          weekEndDate.setTime(lastDay.getTime());
        }
        
        weeks.push({
          number: weekNum++,
          start: new Date(weekStart),
          end: new Date(weekEndDate)
        });
        
        currentDate = new Date(weekEndDate);
        currentDate.setDate(currentDate.getDate() + 1);
        
        // Prevent infinite loop
        if (weeks.length > 10) break;
      }
      
      return weeks;
    };

    // ========== FETCH ALL DATA ==========
    
    // Revenue calculations
    const todayRevenue = await Payment.aggregate([
      { $match: { paymentDate: { $gte: todayStart, $lte: todayEnd } } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
    ]);

    const weekRevenue = await Payment.aggregate([
      { $match: { paymentDate: { $gte: weekStart, $lte: weekEnd } } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
    ]);

    const monthRevenue = await Payment.aggregate([
      { $match: { paymentDate: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
    ]);

    // Daily revenue breakdown
    const dailyRevenueBreakdown = await Payment.aggregate([
      { $match: { paymentDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$paymentDate" } },
          total: { $sum: "$amount" },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Weekly revenue breakdown
    const weeks = getWeeksInMonth();
    const weeklyRevenueBreakdown = await Promise.all(weeks.map(async (week) => {
      const weekRevenueData = await Payment.aggregate([
        { $match: { paymentDate: { $gte: week.start, $lte: week.end } } },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }
      ]);
      return {
        week: week.number,
        total: weekRevenueData[0]?.total || 0,
        count: weekRevenueData[0]?.count || 0
      };
    }));

    // Revenue by subscription type with counts
    const revenueByType = await Payment.aggregate([
      { $match: { paymentDate: { $gte: start, $lte: end } } },
      { $lookup: { from: "subscriptions", localField: "subscriptionId", foreignField: "_id", as: "subscription" } },
      { $unwind: "$subscription" },
      { 
        $group: { 
          _id: "$subscription.type", 
          total: { $sum: "$amount" },
          count: { $addToSet: "$subscriptionId" } // Unique subscriptions
        } 
      }
    ]);

    // Format subscription counts
    const subscriptionCountByType = revenueByType.map(r => ({
      _id: r._id,
      count: r.count.length
    }));

    // All subscriptions this month
    const subscriptionsThisMonth = await Subscription.find({
      createdAt: { $gte: start, $lte: end }
    })
      .populate("clientId", "fullName phone")
      .populate("createdBy", "name role")
      .sort({ createdAt: -1 });

    // All clients with their data
    const allClients = await Client.find().sort({ createdAt: -1 });
    
    // Client check-ins this month with last check-in
    const clientCheckIns = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      { $group: { _id: "$clientId", count: { $sum: 1 }, lastCheckIn: { $max: "$date" } } }
    ]);

    // Get last check-in for all clients (not just this month)
    const allClientLastCheckIns = await Attendance.aggregate([
      { $group: { _id: "$clientId", lastCheckIn: { $max: "$date" } } }
    ]);

    // Get active subscriptions for each client
    const activeSubscriptionsMap = {};
    const activeSubs = await Subscription.find({ status: "active" }).select("clientId");
    activeSubs.forEach(sub => {
      if (!activeSubscriptionsMap[sub.clientId]) {
        activeSubscriptionsMap[sub.clientId] = true;
      }
    });

    // Attendance stats
    const checkInsToday = await Attendance.countDocuments({ date: { $gte: todayStart, $lte: todayEnd } });
    const checkInsThisWeek = await Attendance.countDocuments({ date: { $gte: weekStart, $lte: weekEnd } });
    const checkInsThisMonth = await Attendance.countDocuments({ date: { $gte: start, $lte: end } });
    
    const activeClientsInMonth = await Subscription.distinct("clientId", {
      $or: [{ startDate: { $lte: end }, endDate: { $gte: start } }]
    });
    const avgCheckInsPerClient = activeClientsInMonth.length > 0 
      ? (checkInsThisMonth / activeClientsInMonth.length).toFixed(1) 
      : 0;

    // Most/Least active clients
    const clientActivity = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      { $group: { _id: "$clientId", checkIns: { $sum: 1 } } },
      { $sort: { checkIns: -1 } },
      { $lookup: { from: "clients", localField: "_id", foreignField: "_id", as: "client" } },
      { $unwind: "$client" }
    ]);

    // ========== GENERATE PDF ==========
    
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const monthName = start.toLocaleString("default", { month: "long" });
    
    // Set response headers
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="monthly-report-${monthName}-${reportYear}.pdf"`
    );

    doc.pipe(res);

    // Helper functions
    const formatCurrency = (amount) => `$${(amount || 0).toFixed(2)}`;
    const formatDate = (date) => date ? new Date(date).toLocaleDateString("en-US") : "N/A";

    // Table helper function
    const drawTable = (doc, table, startY, options = {}) => {
      const { cellPadding = 5, fontSize = 9, headerFontSize = 10 } = options;
      let y = startY;
      const pageWidth = doc.page.width - 100; // margins
      const colWidths = options.colWidths || table.headers.map(() => pageWidth / table.headers.length);

      // Draw header
      doc.fontSize(headerFontSize).font('Helvetica-Bold');
      let x = 50;
      table.headers.forEach((header, i) => {
        doc.text(header, x, y, { width: colWidths[i], align: options.aligns?.[i] || 'left' });
        x += colWidths[i];
      });
      
      // Draw header underline
      y += 15;
      doc.moveTo(50, y).lineTo(50 + pageWidth, y).stroke();
      y += 5;

      // Draw rows
      doc.fontSize(fontSize).font('Helvetica');
      table.rows.forEach((row, rowIndex) => {
        // Check if we need a new page
        if (y > doc.page.height - 100 && rowIndex < table.rows.length) {
          doc.addPage();
          y = 50;
          // Redraw header on new page
          doc.fontSize(headerFontSize).font('Helvetica-Bold');
          x = 50;
          table.headers.forEach((header, i) => {
            doc.text(header, x, y, { width: colWidths[i], align: options.aligns?.[i] || 'left' });
            x += colWidths[i];
          });
          y += 15;
          doc.moveTo(50, y).lineTo(50 + pageWidth, y).stroke();
          y += 5;
          doc.fontSize(fontSize).font('Helvetica');
        }

        x = 50;
        row.forEach((cell, i) => {
          doc.text(String(cell || ''), x, y, { width: colWidths[i], align: options.aligns?.[i] || 'left' });
          x += colWidths[i];
        });
        y += cellPadding + 12;
      });

      return y + 10;
    };

    // ========== PAGE 1: COVER PAGE ==========
    const centerY = doc.page.height / 2;
    doc.fontSize(28).font('Helvetica-Bold').text("Monthly Gym Management Report", 50, centerY - 80, { align: 'center', width: doc.page.width - 100 });
    doc.fontSize(20).font('Helvetica').text(`${monthName} ${reportYear}`, 50, centerY - 40, { align: 'center', width: doc.page.width - 100 });
    doc.fontSize(14).font('Helvetica-Oblique').text("Financial & Activity Overview", 50, centerY - 10, { align: 'center', width: doc.page.width - 100 });
    
    // Footer on cover
    const footerY = doc.page.height - 80;
    doc.fontSize(10).font('Helvetica').text(`Generated on: ${now.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`, 50, footerY, { align: 'center' });
    doc.fontSize(9).text("Gym Management System - Automated Report", 50, footerY + 15, { align: 'center' });

    // ========== PAGE 2: FINANCIAL OVERVIEW ==========
    doc.addPage();
    doc.fontSize(18).font('Helvetica-Bold').text("Financial Overview", 50, 50);

    // Revenue summary table
    const revenueTable = {
      headers: ['Period', 'Revenue'],
      rows: [
        ['Today', formatCurrency(todayRevenue[0]?.total || 0)],
        ['This Week', formatCurrency(weekRevenue[0]?.total || 0)],
        ['This Month', formatCurrency(monthRevenue[0]?.total || 0)],
        ['Total Monthly Revenue', formatCurrency(monthRevenue[0]?.total || 0)]
      ]
    };
    let yPos = drawTable(doc, revenueTable, 100, { 
      colWidths: [300, 200], 
      aligns: ['left', 'right'],
      headerFontSize: 12,
      fontSize: 10
    });

    yPos += 20;
    doc.fontSize(14).font('Helvetica-Bold').text("Revenue Breakdown by Subscription Type", 50, yPos);
    yPos += 25;

    // Revenue by type table
    const revenueByTypeTable = {
      headers: ['Subscription Type', 'Number of Subscriptions', 'Total Revenue'],
      rows: revenueByType.map(r => [
        r._id.charAt(0).toUpperCase() + r._id.slice(1),
        String(r.count.length || 0),
        formatCurrency(r.total)
      ])
    };
    if (revenueByTypeTable.rows.length === 0) {
      revenueByTypeTable.rows.push(['No revenue data', '-', '-']);
    }
    drawTable(doc, revenueByTypeTable, yPos, {
      colWidths: [200, 200, 150],
      aligns: ['left', 'center', 'right'],
      headerFontSize: 11,
      fontSize: 10
    });

    // ========== PAGE 3: DAILY & WEEKLY BREAKDOWN ==========
    doc.addPage();
    doc.fontSize(18).font('Helvetica-Bold').text("Daily & Weekly Revenue Breakdown", 50, 50);

    // Daily revenue table
    doc.fontSize(14).font('Helvetica-Bold').text("Daily Revenue", 50, 100);
    const dailyTable = {
      headers: ['Date', 'Total Payments', 'Number of Payments'],
      rows: dailyRevenueBreakdown.length > 0
        ? dailyRevenueBreakdown.map(d => [
            formatDate(new Date(d._id + 'T00:00:00')),
            formatCurrency(d.total),
            String(d.count)
          ])
        : [['No daily revenue data', '-', '-']]
    };
    yPos = drawTable(doc, dailyTable, 130, {
      colWidths: [200, 200, 150],
      aligns: ['left', 'right', 'center']
    });

    doc.moveDown(0.5);
    doc.fontSize(14).font('Helvetica-Bold').text("Weekly Revenue", 50, yPos);
    yPos += 25;

    // Weekly revenue table
    const weeklyTable = {
      headers: ['Week', 'Total Revenue', 'Number of Payments'],
      rows: weeklyRevenueBreakdown.map(w => [
        `Week ${w.week}`,
        formatCurrency(w.total),
        String(w.count)
      ])
    };
    drawTable(doc, weeklyTable, yPos, {
      colWidths: [200, 200, 150],
      aligns: ['left', 'right', 'center']
    });

    // ========== PAGE 4: SUBSCRIPTIONS DETAILS ==========
    doc.addPage();
    doc.fontSize(18).font('Helvetica-Bold').text("Subscriptions This Month", 50, 50);

    const subscriptionsTable = {
      headers: ['Client Name', 'Phone', 'Type', 'Price', 'Start Date', 'End Date', 'Status', 'Created By'],
      rows: subscriptionsThisMonth.length > 0
        ? subscriptionsThisMonth.map(sub => [
            sub.clientId?.fullName || 'N/A',
            sub.clientId?.phone || 'N/A',
            sub.type.charAt(0).toUpperCase() + sub.type.slice(1),
            formatCurrency(sub.price),
            formatDate(sub.startDate),
            formatDate(sub.endDate),
            sub.status.charAt(0).toUpperCase() + sub.status.slice(1),
            sub.createdBy?.name ? (sub.createdBy.role === 'admin' ? 'Admin' : 'Worker') : 'System'
          ])
        : [['No subscriptions this month', '-', '-', '-', '-', '-', '-', '-']]
    };
    drawTable(doc, subscriptionsTable, 100, {
      colWidths: [100, 90, 60, 70, 80, 80, 60, 70],
      fontSize: 8,
      headerFontSize: 9
    });

    // ========== PAGE 5: CLIENTS OVERVIEW ==========
    doc.addPage();
    doc.fontSize(18).font('Helvetica-Bold').text("Clients Summary", 50, 50);

    // Build clients data
    const clientsWithData = allClients.map(client => {
      const checkInData = clientCheckIns.find(c => c._id.toString() === client._id.toString());
      const lastCheckInData = allClientLastCheckIns.find(c => c._id.toString() === client._id.toString());
      return {
        name: client.fullName,
        gender: client.gender || 'N/A',
        phone: client.phone || 'N/A',
        hasActiveSubscription: activeSubscriptionsMap[client._id] ? 'Yes' : 'No',
        checkInsThisMonth: checkInData?.count || 0,
        lastCheckIn: lastCheckInData?.lastCheckIn || null
      };
    });

    const clientsTable = {
      headers: ['Client Name', 'Gender', 'Phone', 'Active Subscription', 'Check-ins This Month'],
      rows: clientsWithData.length > 0
        ? clientsWithData.map(c => [
            c.name,
            c.gender.charAt(0).toUpperCase() + c.gender.slice(1),
            c.phone,
            c.hasActiveSubscription,
            String(c.checkInsThisMonth)
          ])
        : [['No clients', '-', '-', '-', '-']]
    };
    drawTable(doc, clientsTable, 100, {
      colWidths: [150, 80, 120, 120, 100],
      fontSize: 9
    });

    // ========== PAGE 6: ATTENDANCE REPORT ==========
    doc.addPage();
    doc.fontSize(18).font('Helvetica-Bold').text("Attendance Report", 50, 50);

    // Attendance summary table
    doc.fontSize(14).font('Helvetica-Bold').text("Attendance Summary", 50, 100);
    const attendanceSummaryTable = {
      headers: ['Period', 'Check-ins'],
      rows: [
        ['Today', String(checkInsToday)],
        ['This Week', String(checkInsThisWeek)],
        ['This Month', String(checkInsThisMonth)],
        ['Average per Client', String(avgCheckInsPerClient)]
      ]
    };
    yPos = drawTable(doc, attendanceSummaryTable, 130, {
      colWidths: [300, 200],
      aligns: ['left', 'right']
    });

    yPos += 20;
    doc.fontSize(14).font('Helvetica-Bold').text("Attendance by Client", 50, yPos);
    yPos += 25;

    // Get last check-ins for all clients efficiently
    const lastCheckInsMap = {};
    allClientLastCheckIns.forEach(item => {
      if (item._id) {
        lastCheckInsMap[item._id.toString()] = item.lastCheckIn;
      }
    });

    // Attendance by client table
    const attendanceByClientTable = {
      headers: ['Client Name', 'Total Check-ins', 'Last Check-in Date'],
      rows: clientActivity.length > 0
        ? clientActivity.slice(0, 30).map(a => [ // Limit to 30 for readability
            a.client?.fullName || 'N/A',
            String(a.checkIns),
            formatDate(lastCheckInsMap[a._id.toString()])
          ])
        : [['No attendance data', '-', '-']]
    };
    drawTable(doc, attendanceByClientTable, yPos, {
      colWidths: [250, 150, 150],
      fontSize: 9
    });

    // ========== PAGE 7: INSIGHTS & PERFORMANCE ==========
    doc.addPage();
    doc.fontSize(18).font('Helvetica-Bold').text("Insights & Performance", 50, 50);

    // Calculate insights
    const totalMonthRevenue = monthRevenue[0]?.total || 0;
    const bestSubscriptionType = revenueByType.length > 0
      ? revenueByType.reduce((max, r) => r.total > max.total ? r : max, revenueByType[0])
      : null;
    
    const mostActive = clientActivity.length > 0 ? clientActivity[0] : null;
    const leastActive = clientActivity.length > 0 ? clientActivity[clientActivity.length - 1] : null;
    
    const engagementLevel = parseFloat(avgCheckInsPerClient) >= 7 ? "High" :
                           parseFloat(avgCheckInsPerClient) >= 4 ? "Medium" : "Low";
    
    // Previous month comparison (simplified - would need actual comparison)
    const revenueTrend = totalMonthRevenue > 0 ? "Positive" : "Neutral";

    yPos = 100;
    doc.fontSize(12).font('Helvetica');
    
    // Insights content
    const insights = [
      `Best Subscription Type: ${bestSubscriptionType ? (bestSubscriptionType._id.charAt(0).toUpperCase() + bestSubscriptionType._id.slice(1)) + ` (${formatCurrency(bestSubscriptionType.total)})` : 'N/A'}`,
      `Most Active Client: ${mostActive ? mostActive.client.fullName + ` (${mostActive.checkIns} check-ins)` : 'N/A'}`,
      `Least Active Client: ${leastActive ? leastActive.client.fullName + ` (${leastActive.checkIns} check-ins)` : 'N/A'}`,
      `Client Engagement Level: ${engagementLevel}`,
      `Revenue Trend: ${revenueTrend}`
    ];

    insights.forEach(insight => {
      doc.text(`• ${insight}`, 50, yPos);
      yPos += 20;
    });

    // Footer on last page
    doc.fontSize(9).font('Helvetica-Oblique');
    const lastPageFooterY = doc.page.height - 50;
    doc.text(`Report generated on: ${now.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`, 50, lastPageFooterY);
    doc.text("System name: Gym Management System", 50, lastPageFooterY + 12);
    doc.text("Generated automatically", 50, lastPageFooterY + 24);

    doc.end();
  } catch (err) {
    console.error("PDF generation error:", err);
    res.status(500).json({ message: "Server error generating PDF" });
  }
};

// 👷 Worker Dashboard Stats (No financial data)
exports.getWorkerDashboardStats = async (req, res) => {
  try {
    const workerId = req.user.userId;
    const now = new Date();
    
    // Today's date range
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setHours(23, 59, 59, 999);

    // Total clients (read-only)
    const totalClients = await Client.countDocuments();

    // Active subscriptions
    const activeSubscriptions = await Subscription.countDocuments({ status: "active" });

    // Today's check-ins by this worker only
    const todayCheckIns = await Attendance.countDocuments({
      recordedBy: workerId,
      date: { $gte: todayStart, $lte: todayEnd }
    });

    // Total check-ins by this worker (all time) - optional
    const totalCheckInsByWorker = await Attendance.countDocuments({
      recordedBy: workerId
    });

    res.json({
      totalClients,
      activeSubscriptions,
      todayCheckIns,
      totalCheckInsByWorker
    });
  } catch (err) {
    console.error("Worker dashboard stats error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
