const { connectDB } = require('../config/db');
const { runNewJobNotificationTask } = require('./newJobCron');

async function main() {
  await connectDB();
  const result = await runNewJobNotificationTask();
  console.log('done', result);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
