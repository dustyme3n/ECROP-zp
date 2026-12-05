const nodemailer = require('nodemailer');

async function sendEmail({ to, subject, text, html }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}\n${text}`);
    }
    return { delivered: false, devLogged: true };
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS
    }
  });

  await transporter.sendMail({
    from: EMAIL_FROM || 'no-reply@ecrop-zp.local',
    to,
    subject,
    text,
    html
  });

  return { delivered: true };
}

module.exports = { sendEmail };
