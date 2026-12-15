const path = require('path');
const ejs = require('ejs');
const nodemailer = require('nodemailer');
const config = require('../config/env');

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  if (!config.mail.host) {
    return null;
  }
  cachedTransporter = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.secure,
    auth: config.mail.user
      ? {
          user: config.mail.user,
          pass: config.mail.pass,
        }
      : undefined,
    tls: {
      rejectUnauthorized: false,
    },
  });
  return cachedTransporter;
}

async function renderMailTemplate(templateName, data) {
  const templatePath = path.resolve(__dirname, '../../views/mail', `${templateName}.ejs`);
  return ejs.renderFile(templatePath, {
    ...data,
    appUrl: config.appUrl,
  });
}

async function sendMail({ to, subject, template, data }) {
  const html = await renderMailTemplate(template, data);
  const transporter = getTransporter();
  if (!transporter) {
    return { skipped: true, reason: 'MAIL_HOST not configured', html };
  }
  return transporter.sendMail({
    from: `"${config.mail.fromName}" <${config.mail.fromAddress}>`,
    to,
    subject,
    html,
  });
}

async function sendWelcomeEmail({ to, name }) {
  return sendMail({
    to,
    subject: 'Welcome!',
    template: 'welcome_mail',
    data: { name },
  });
}

async function sendOtpEmail({ to, otp, subject = 'Your Otp!' }) {
  return sendMail({
    to,
    subject,
    template: 'new_job_mail',
    data: { otp },
  });
}

module.exports = {
  renderMailTemplate,
  sendMail,
  sendWelcomeEmail,
  sendOtpEmail,
};
