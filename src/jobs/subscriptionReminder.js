const cron = require("node-cron");
const Subscription = require("../models/Subscription");
const {
  sendExpirationReminder,
  sendExpiredNotification,
} = require("../services/whatsappService");
const Notification = require("../models/Notification");

// Run every day at 9 AM
cron.schedule("0 9 * * *", async () => {
  console.log("🔔 Checking subscriptions for reminders and expirations...");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 1 day before expiration
  const oneDayBefore = new Date(today);
  oneDayBefore.setDate(today.getDate() + 1);
  oneDayBefore.setHours(23, 59, 59, 999);

  // 3 days before expiration
  const threeDaysBefore = new Date(today);
  threeDaysBefore.setDate(today.getDate() + 3);
  threeDaysBefore.setHours(23, 59, 59, 999);

  try {
    // Find subscriptions expiring in 1 day
    const expiringIn1Day = await Subscription.find({
      endDate: {
        $gte: new Date(oneDayBefore.getFullYear(), oneDayBefore.getMonth(), oneDayBefore.getDate()),
        $lte: oneDayBefore,
      },
      status: "active",
    }).populate("clientId");

    // Find subscriptions expiring in 3 days
    const expiringIn3Days = await Subscription.find({
      endDate: {
        $gte: new Date(threeDaysBefore.getFullYear(), threeDaysBefore.getMonth(), threeDaysBefore.getDate()),
        $lte: threeDaysBefore,
      },
      status: "active",
    }).populate("clientId");

    // Find expired subscriptions (expired today or before)
    const expired = await Subscription.find({
      endDate: { $lt: today },
      status: "active",
    }).populate("clientId");

    // Send 1-day reminders
    for (const sub of expiringIn1Day) {
      // Check if reminder was already sent today
      const alreadySent = await Notification.findOne({
        clientId: sub.clientId._id,
        type: "expiry_reminder_1day",
        sentAt: { $gte: today },
      });

      if (!alreadySent && sub.clientId && sub.clientId.phone) {
        try {
          await sendExpirationReminder(sub.clientId._id, 1);
          console.log(`✅ Sent 1-day reminder to ${sub.clientId.fullName}`);
        } catch (error) {
          console.error(`❌ Failed to send 1-day reminder to ${sub.clientId.fullName}:`, error);
        }
      }
    }

    // Send 3-day reminders
    for (const sub of expiringIn3Days) {
      // Check if reminder was already sent today
      const alreadySent = await Notification.findOne({
        clientId: sub.clientId._id,
        type: "expiry_reminder_3days",
        sentAt: { $gte: today },
      });

      if (!alreadySent && sub.clientId && sub.clientId.phone) {
        try {
          await sendExpirationReminder(sub.clientId._id, 3);
          console.log(`✅ Sent 3-day reminder to ${sub.clientId.fullName}`);
        } catch (error) {
          console.error(`❌ Failed to send 3-day reminder to ${sub.clientId.fullName}:`, error);
        }
      }
    }

    // Send expired notifications and update subscription status
    for (const sub of expired) {
      // Check if notification was already sent today
      const alreadySent = await Notification.findOne({
        clientId: sub.clientId._id,
        type: "subscription_expired",
        sentAt: { $gte: today },
      });

      if (!alreadySent && sub.clientId && sub.clientId.phone) {
        try {
          await sendExpiredNotification(sub.clientId._id);
          // Update subscription status to expired
          sub.status = "expired";
          await sub.save();
          console.log(`✅ Sent expiration notification to ${sub.clientId.fullName}`);
        } catch (error) {
          console.error(`❌ Failed to send expiration notification to ${sub.clientId.fullName}:`, error);
        }
      } else if (!alreadySent) {
        // Still mark as expired even if we can't send message
        sub.status = "expired";
        await sub.save();
      }
    }

    console.log(`✅ Subscription check completed. 1-day: ${expiringIn1Day.length}, 3-day: ${expiringIn3Days.length}, Expired: ${expired.length}`);
  } catch (error) {
    console.error("❌ Error in subscription reminder job:", error);
  }
});
