import axios from 'axios';
import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { interpolateString } from '../../utils/templateParser.js';

let cachedTransporter = null;
let cachedMode = null;

async function getTransporter() {
  if (cachedTransporter) {
    return { transporter: cachedTransporter, mode: cachedMode };
  }

  if (env.smtp.host) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user
        ? {
            user: env.smtp.user,
            pass: env.smtp.pass,
          }
        : undefined,
    });
    cachedMode = 'smtp';
    return { transporter: cachedTransporter, mode: cachedMode };
  }

  // Fallback to Ethereal test account in development
  const testAccount = await nodemailer.createTestAccount();
  cachedTransporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  cachedMode = 'ethereal';
  console.log(`[Email] Using Ethereal test account: ${testAccount.user}`);
  return { transporter: cachedTransporter, mode: cachedMode };
}

/**
 * Executes a SEND_EMAIL action step.
 * - Uses Resend HTTP API when RESEND_API_KEY is set (ideal for free Render hosting)
 * - Otherwise uses configured SMTP via Nodemailer
 * - Otherwise auto-provisions an Ethereal test account for local dev
 */
export async function executeSendEmail(config, context) {
  const to = interpolateString(config.to || '', context).trim();
  const subject = interpolateString(config.subject || '', context).trim();
  const body = interpolateString(config.body || '', context);

  const resolvedInput = {
    to,
    from: env.smtp.from,
    subject,
    body,
  };

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    const err = new Error(`Invalid recipient email address: "${to}"`);
    err.resolvedInput = resolvedInput;
    throw err;
  }

  try {
    if (env.resendApiKey) {
      const resp = await axios.post(
        'https://api.resend.com/emails',
        {
          from: env.smtp.from,
          to: [to],
          subject,
          text: body,
        },
        {
          headers: {
            Authorization: `Bearer ${env.resendApiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        }
      );
      return {
        resolvedInput,
        output: {
          provider: 'resend',
          messageId: resp.data?.id || null,
          accepted: [to],
        },
      };
    }

    const { transporter, mode } = await getTransporter();
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text: body,
    });

    const previewUrl = mode === 'ethereal' ? nodemailer.getTestMessageUrl(info) : null;
    if (previewUrl) {
      console.log(`[Email] Ethereal preview URL: ${previewUrl}`);
    }

    return {
      resolvedInput,
      output: {
        provider: mode,
        messageId: info.messageId,
        accepted: info.accepted,
        previewUrl: previewUrl || undefined,
      },
    };
  } catch (err) {
    err.resolvedInput = resolvedInput;
    throw err;
  }
}
