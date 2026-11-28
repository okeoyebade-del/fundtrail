import "server-only";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const FROM = () => process.env.EMAIL_FROM || "FundTrail <onboarding@resend.dev>"; // empty counts as unset

/**
 * Sends transactional email.
 *   1. RESEND_API_KEY set → Resend
 *   2. else SMTP_URL set (smtp://user:pass@host:587) → SMTP via nodemailer
 *   3. else, in development only → prints the email to the server console
 */
export async function sendEmail(msg: EmailMessage): Promise<void> {
  if (process.env.RESEND_API_KEY) {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({ from: FROM(), to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
    if (error) throw new Error(`Resend: ${error.message}`);
    return;
  }

  if (process.env.SMTP_URL) {
    const nodemailer = (await import("nodemailer")).default;
    const transport = nodemailer.createTransport(process.env.SMTP_URL);
    await transport.sendMail({ from: FROM(), to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(`\n[FundTrail dev email] to=${msg.to}\nsubject: ${msg.subject}\n${msg.text}\n`);
    return;
  }

  throw new Error("No email provider configured. Set RESEND_API_KEY or SMTP_URL.");
}
