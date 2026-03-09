const Attendance = require('../models/Attendance');
const Subscription = require('../models/Subscription');

// ✅ Check-in
const checkIn = async (req, res) => {
  try {
    const { clientId } = req.body;

    if (!clientId) {
      return res.status(400).json({ message: 'Client ID is required' });
    }

    // 1️⃣ نقلبو على اشتراك active
    const subscription = await Subscription.findOne({
      clientId,
      status: 'active',
    });

    if (!subscription) {
      return res
        .status(403)
        .json({ message: 'No active subscription' });
    }

    if (subscription.remainingSessions <= 0) {
      subscription.status = 'expired';
      await subscription.save();
      return res
        .status(403)
        .json({ message: 'Subscription expired' });
    }

    // 2️⃣ نقص session
    subscription.remainingSessions -= 1;
    if (subscription.remainingSessions === 0) {
      subscription.status = 'expired';
    }
    await subscription.save();

    // 3️⃣ سجّل attendance
    const attendance = await Attendance.create({
      clientId,
      recordedBy: req.user.userId,
    });

    res.status(201).json({
      message: 'Check-in successful',
      remainingSessions: subscription.remainingSessions,
      attendance,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { checkIn };
