const { User } = require('../models');
const { sendPushNotification } = require('../services/fcmService');

function index(req, res) {
  return res.render('pushNotification', {
    success: req.query.success || null,
  });
}

async function pushNotification(req, res) {
  try {
    const title = req.body?.title || req.query?.title || 'iJobHunt';
    const body = req.body?.body || req.query?.body || '';

    const users = await User.find({ device_token: { $ne: null } }).select('device_token');
    const tokens = users.map((u) => u.device_token).filter(Boolean);

    const response = await sendPushNotification({ tokens, title, body });
    return res.json(response);
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
}

module.exports = { index, pushNotification };
