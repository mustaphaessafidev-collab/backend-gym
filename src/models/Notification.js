const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      default: null,
    },

    message: {
      type: String,
      required: true,
    },

    type: {
      type: String,
      enum: [
        'expiry',
        'expiry_reminder_1day',
        'expiry_reminder_3days',
        'subscription_expired',
        'subscription_confirmation',
        'broadcast',
        'manual'
      ],
      required: true,
    },

    status: {
      type: String,
      enum: ['sent', 'failed'],
      default: 'sent',
    },

    error: {
      type: String,
    },

    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
