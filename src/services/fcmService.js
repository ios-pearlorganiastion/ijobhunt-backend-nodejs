const axios = require('axios');
const config = require('../config/env');
const User = require('../models/User');

/**
 * Sends a Firebase Cloud Messaging push notification to the given device tokens.
 */
async function sendPushNotification({ tokens, title, body }) {
  const registrationIds = (tokens || []).filter(Boolean);
  if (registrationIds.length === 0 || !config.fcm.serverKey) {
    return { skipped: true, count: registrationIds.length };
  }

  const payload = {
    registration_ids: registrationIds,
    notification: {
      title: title || 'iJobHunt',
      body: body || '',
    },
  };

  const response = await axios.post(config.fcm.apiUrl, payload, {
    headers: {
      Authorization: `key=${config.fcm.serverKey}`,
      'Content-Type': 'application/json',
    },
    timeout: 10000,
  });

  return response.data;
}

/**
 * Mirrors Laravel's JobObserver::created() behavior when a new job is created.
 */
async function notifyEmployeesOnJobCreated(job) {
  try {
    const employees = await User.find({
      user_type: 'EMPLOYEE',
      device_token: { $ne: null },
    }).select('device_token');

    const tokens = employees.map((u) => u.device_token).filter(Boolean);
    return await sendPushNotification({
      tokens,
      title: 'iJobHunt',
      body: `You have a notification from iJobhunt jobs of ${job.job_title}`,
    });
  } catch (err) {
    return { error: err.message };
  }
}

module.exports = {
  sendPushNotification,
  notifyEmployeesOnJobCreated,
};
