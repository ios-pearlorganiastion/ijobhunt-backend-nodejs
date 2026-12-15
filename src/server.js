const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { startNewJobCron } = require('./jobs/newJobCron');

async function startServer() {
  await connectDB();
  console.log('Connected to MongoDB');

  const app = createApp();

  if (config.enableCron) {
    startNewJobCron();
  }

  app.listen(config.port, () => {
    console.log(`${config.appName} Node.js backend running on port ${config.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
