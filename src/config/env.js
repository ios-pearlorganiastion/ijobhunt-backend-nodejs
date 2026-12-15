require('dotenv').config();

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 8000,
  appName: process.env.APP_NAME || 'iJobHunt',
  appUrl: process.env.APP_URL || 'http://localhost:8000',
  sessionSecret: process.env.SESSION_SECRET || 'ijobhunt-dev-secret-change-me',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ijobhunts_db',
  fcm: {
    serverKey: process.env.FCM_SERVER_KEY || '',
    apiUrl: process.env.FCM_API_URL || 'https://fcm.googleapis.com/fcm/send',
  },
  mail: {
    host: process.env.MAIL_HOST || '',
    port: Number(process.env.MAIL_PORT) || 587,
    secure: process.env.MAIL_SECURE === 'true',
    user: process.env.MAIL_USERNAME || '',
    pass: process.env.MAIL_PASSWORD || '',
    fromAddress: process.env.MAIL_FROM_ADDRESS || 'hello@example.com',
    fromName: process.env.MAIL_FROM_NAME || 'iJobHunt',
  },
  paypal: {
    mode: process.env.PAYPAL_MODE || 'sandbox',
    clientId: process.env.PAYPAL_CLIENT_ID || '',
    clientSecret: process.env.PAYPAL_CLIENT_SECRET || '',
    sandboxUsername: process.env.PAYPAL_SANDBOX_API_USERNAME || '',
    sandboxPassword: process.env.PAYPAL_SANDBOX_API_PASSWORD || '',
    sandboxSecret: process.env.PAYPAL_SANDBOX_API_SECRET || '',
    currency: process.env.PAYPAL_CURRENCY || 'USD',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  enableCron: process.env.ENABLE_CRON !== 'false',
};
