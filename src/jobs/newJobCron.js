const cron = require('node-cron');
const { Job, User } = require('../models');
const { sendPushNotification } = require('../services/fcmService');

/**
 * Mirrors Laravel's `auto:newJob` console command (`NewJobCommand.php`),
 * scheduled daily in `app/Console/Kernel.php`. notificationssss
 */
async function runNewJobNotificationTask() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  const jobs = await Job.find({
    created_at: { $gte: startOfMonth, $lte: endOfMonth },
  });

  const employers = await User.find({
    user_type: 'EMPLOYER',
    device_token: { $ne: null },
  }).select('device_token');

  const tokens = employers.map((u) => u.device_token).filter(Boolean);
  if (tokens.length === 0) {
    return { sent: 0, jobsChecked: jobs.length };
  }
// job count
  for (const job of jobs) {
    await sendPushNotification({
      tokens,
      title: 'iJobHunt',
      body: `You have a job matching candidate from iJobhunt of ${job.job_title}`,
    });
  }

  return { sent: jobs.length, jobsChecked: jobs.length };
}

function startNewJobCron() {
  return cron.schedule('0 0 * * *', async () => {
    try {
      await runNewJobNotificationTask();
    } catch (err) {
      console.error('Cron auto:newJob failed:', err.message);
    }
  });
}

module.exports = { runNewJobNotificationTask, startNewJobCron };
