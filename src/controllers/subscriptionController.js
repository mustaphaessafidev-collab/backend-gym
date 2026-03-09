const Subscription = require("../models/Subscription");
const Attendance = require("../models/Attendance");
const Payment = require("../models/Payment");
// WhatsApp notifications removed

// ➕ Create subscription
const createSubscription = async (req, res) => {
  try {
    const { clientId, price, type } = req.body;

    if (!clientId || !price || !type) {
      return res.status(400).json({ message: "All fields are required" });
    }

    let durationDays = 0;
    let sessionsPerWeek = 0;

    if (type === "monthly") {
      durationDays = 30;
      sessionsPerWeek = 4; // 🔥 4 حصص كل أسبوع
    } else if (type === "weekly") {
      durationDays = 7;
      sessionsPerWeek = 5;
    } else if (type === "daily") {
      durationDays = 1;
      sessionsPerWeek = 1;
    }

    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + durationDays);

    const subscription = await Subscription.create({
      clientId,
      type,
      price,
      sessionsPerWeek,
      weeklySessionsUsed: 0,
      currentWeekStart: null,
      startDate,
      endDate,
      createdBy: req.user.userId,
    });

    await Payment.create({
      clientId,
      subscriptionId: subscription._id,
      amount: price,
      receivedBy: req.user.userId
    });

    res.status(201).json(subscription);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
// 💰 Create payment automatically


// 🔄 Renew subscription
const renewSubscription = async (req, res) => {
  try {
    const { id } = req.params;

    const subscription = await Subscription.findById(id);
    if (!subscription) {
      return res.status(404).json({ message: "Subscription not found" });
    }

    const now = new Date();

    let durationDays = 0;

    if (subscription.type === "monthly") {
      durationDays = 30;
    } else if (subscription.type === "weekly") {
      durationDays = 7;
    } else if (subscription.type === "daily") {
      durationDays = 1;
    }

    subscription.startDate = now;
    subscription.endDate = new Date(
      now.getTime() + durationDays * 24 * 60 * 60 * 1000
    );

    subscription.weeklySessionsUsed = 0;
    subscription.currentWeekStart = null;
    subscription.status = "active";
    await Payment.create({
      clientId: subscription.clientId,
      subscriptionId: subscription._id,
      amount: subscription.price,
      receivedBy: req.user.userId,
    });
    await subscription.save();

    res.json({
      message: "Subscription renewed successfully",
      subscription,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
function getWeekStart(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setHours(0, 0, 0, 0);
  return new Date(d.setDate(diff));
}

// 🎯 Use session
const useSession = async (req, res) => {
  try {
    const { clientId } = req.params;

    const subscription = await Subscription.findOne({
      clientId,
      status: "active",
    });

    if (!subscription) {
      return res.status(404).json({ message: "No active subscription" });
    }

    const now = new Date();

    if (now > subscription.endDate) {
      subscription.status = "expired";
      await subscription.save();
      return res.status(400).json({ message: "Subscription expired" });
    }

    const weekStart = getWeekStart(now);

    // أسبوع جديد؟
    if (
      !subscription.currentWeekStart ||
      subscription.currentWeekStart.getTime() !== weekStart.getTime()
    ) {
      subscription.currentWeekStart = weekStart;
      subscription.weeklySessionsUsed = 0;
    }

    if (subscription.weeklySessionsUsed >= subscription.sessionsPerWeek) {
      return res.status(400).json({
        message: "Weekly sessions limit reached",
      });
    }

    subscription.weeklySessionsUsed += 1;
    await subscription.save();

    // Create attendance record (per worker)
    await Attendance.create({
      clientId,
      date: now,
      recordedBy: req.user.userId,
    });

    res.json({
      message: "Check-in successful",
      subscription,
    });
  } catch (error) {
    console.error("Use session error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// 📄 Get all subscriptions (with pagination and search)
const getSubscriptions = async (req, res) => {
  try {
    const Client = require("../models/Client");
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search || "";
    const type = req.query.type || "";

    // Build query
    let query = {};
    
    // Search by client name
    if (search) {
      const clients = await Client.find({ 
        fullName: { $regex: search, $options: "i" } 
      }).select("_id");
      const clientIds = clients.map(c => c._id);
      query.clientId = { $in: clientIds };
    }

    // Filter by subscription type
    if (type && ["daily", "weekly", "monthly"].includes(type)) {
      query.type = type;
    }

    // Get subscriptions with pagination
    const subscriptions = await Subscription.find(query)
      .populate("clientId", "fullName phone email gender")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const total = await Subscription.countDocuments(query);

    // Ensure subscriptions is always an array
    const subscriptionsArray = Array.isArray(subscriptions) ? subscriptions : [];
    
    res.json({
      subscriptions: subscriptionsArray,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit
      }
    });
  } catch (error) {
    console.error("Get subscriptions error:", error);
    // Return empty array structure on error
    res.status(500).json({ 
      subscriptions: [],
      pagination: {
        currentPage: 1,
        totalPages: 0,
        totalItems: 0,
        itemsPerPage: limit
      },
      message: "Server error" 
    });
  }
};
const deleteSubscription = async (req, res) => {
  try {
    const { id } = req.params;

    const subscription = await Subscription.findByIdAndDelete(id);

    if (!subscription) {
      return res.status(404).json({ message: "Subscription not found" });
    }

    res.json({ message: "Subscription deleted" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
module.exports = {
  createSubscription,
  renewSubscription,
  useSession,
  getSubscriptions,
  deleteSubscription,
};
