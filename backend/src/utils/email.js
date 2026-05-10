const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

// Send email
const sendEmail = async (options) => {
  try {
    const transporter = createTransporter();

    const mailOptions = {
      from: `${process.env.FROM_NAME} <${process.env.FROM_EMAIL}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', info.messageId);
    return info;
  } catch (error) {
    console.error('Error sending email:', error);
    throw new Error('Email could not be sent');
  }
};

// Email templates
const emailTemplates = {
  welcome: (name, verificationUrl) => ({
    subject: 'Welcome to Real Customer App!',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3B82F6;">Welcome to Real Customer App!</h2>
        <p>Hi ${name},</p>
        <p>Thank you for signing up! Please verify your email address to get started.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationUrl}" style="background-color: #3B82F6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Verify Email
          </a>
        </div>
        <p>If the button doesn't work, you can also copy and paste this link:</p>
        <p>${verificationUrl}</p>
        <p>Best regards,<br>The Real Customer App Team</p>
      </div>
    `,
    text: `
      Welcome to Real Customer App!
      
      Hi ${name},
      
      Thank you for signing up! Please verify your email address to get started.
      
      Visit this link to verify: ${verificationUrl}
      
      Best regards,
      The Real Customer App Team
    `
  }),

  passwordReset: (name, resetUrl) => ({
    subject: 'Reset Your Password',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #EF4444;">Reset Your Password</h2>
        <p>Hi ${name},</p>
        <p>You requested to reset your password. Click the button below to set a new password.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" style="background-color: #EF4444; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p>If the button doesn't work, you can also copy and paste this link:</p>
        <p>${resetUrl}</p>
        <p>This link will expire in 1 hour.</p>
        <p>If you didn't request this password reset, you can safely ignore this email.</p>
        <p>Best regards,<br>The Real Customer App Team</p>
      </div>
    `,
    text: `
      Reset Your Password
      
      Hi ${name},
      
      You requested to reset your password. Visit this link to set a new password:
      
      ${resetUrl}
      
      This link will expire in 1 hour.
      
      If you didn't request this password reset, you can safely ignore this email.
      
      Best regards,
      The Real Customer App Team
    `
  }),

  teamInvite: (inviterName, organizationName, inviteUrl) => ({
    subject: `You're invited to join ${organizationName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #10B981;">You're Invited!</h2>
        <p>Hi there,</p>
        <p>${inviterName} has invited you to join <strong>${organizationName}</strong> on Real Customer App.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${inviteUrl}" style="background-color: #10B981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Accept Invitation
          </a>
        </div>
        <p>If the button doesn't work, you can also copy and paste this link:</p>
        <p>${inviteUrl}</p>
        <p>This invitation will expire in 7 days.</p>
        <p>Best regards,<br>The Real Customer App Team</p>
      </div>
    `,
    text: `
      You're Invited!
      
      Hi there,
      
      ${inviterName} has invited you to join ${organizationName} on Real Customer App.
      
      Accept invitation here: ${inviteUrl}
      
      This invitation will expire in 7 days.
      
      Best regards,
      The Real Customer App Team
    `
  })
};

module.exports = {
  sendEmail,
  emailTemplates
};
