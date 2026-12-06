import nodemailer from 'nodemailer';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import logger from './logger.js';

let sesClient;

async function sendSesEmail(client, from, to, subject, text) {
  await client.send(new SendEmailCommand({
    FromEmailAddress: from,
    Destination: { ToAddresses: [to] },
    Content: { Simple: { Subject: { Data: subject, Charset: 'UTF-8' }, Body: { Text: { Data: text, Charset: 'UTF-8' } } } }
  }));
}

// Built lazily (not at module load) because index.js requires this module
// before it calls dotenv.config(), so process.env.SMTP_* wouldn't be
// populated yet if this ran at the top level.
function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

async function sendCodeEmail({ toEmail, code, subject, text, purpose }) {
  if (process.env.EMAIL_PROVIDER === 'ses') {
    if (!process.env.SES_FROM || !process.env.AWS_REGION) {
      throw new Error('SES_FROM and AWS_REGION are required for SES email delivery');
    }
    sesClient ||= new SESv2Client({ region: process.env.AWS_REGION });
    await sendSesEmail(sesClient, process.env.SES_FROM, toEmail, subject, text);
    return;
  }
  const transporter = getTransporter();
  if (!transporter) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Email delivery is not configured');
    }
    // No SMTP configured — fall back to logging so the flow is still
    // testable locally without real email credentials.
    logger.info('Email delivery is not configured; using development code', { purpose, toEmail, code });
    return;
  }
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: toEmail,
    subject,
    text
  });
}

function sendTwoFactorEmail(toEmail, code) {
  return sendCodeEmail({
    toEmail,
    code,
    purpose: '2FA',
    subject: 'Your FieldDay verification code',
    text: `Your verification code is ${code}. It expires in 10 minutes.`
  });
}

function sendPasswordResetEmail(toEmail, code) {
  return sendCodeEmail({
    toEmail,
    code,
    purpose: 'Password reset',
    subject: 'Reset your FieldDay password',
    text:
      `Your FieldDay password reset code is ${code}. It expires in 15 minutes.\n\n` +
      'Enter it in the app along with your new password. ' +
      'If you did not request this, you can ignore this email — your password has not changed.'
  });
}

function sendUniversityVerificationEmail(toEmail, code) {
  return sendCodeEmail({
    toEmail,
    code,
    purpose: 'University email verification',
    subject: 'Verify your FieldDay university email',
    text: `Your FieldDay university-email verification code is ${code}. It expires in 10 minutes.\n\nThis verifies control of this mailbox; it does not by itself prove current enrollment.`
  });
}

const mailer = { sendTwoFactorEmail, sendPasswordResetEmail, sendUniversityVerificationEmail };

export { sendTwoFactorEmail, sendPasswordResetEmail, sendUniversityVerificationEmail, sendSesEmail };
export default mailer;
