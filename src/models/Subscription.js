const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
    },

    type: {
      type: String,
      enum: ["monthly", "weekly", "daily"],
      required: true,
    },

    price: {
      type: Number,
      required: true,
    },

    // 🔥 عدد الحصص فالأسبوع
    sessionsPerWeek: {
      type: Number,
      required: true, // مثلا 4
    },

    // شحال تحسب من حصة فهاد الأسبوع
    weeklySessionsUsed: {
      type: Number,
      default: 0,
    },

    // بداية الأسبوع الحالي
    currentWeekStart: {
      type: Date,
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "expired"],
      default: "active",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Subscription", subscriptionSchema);
