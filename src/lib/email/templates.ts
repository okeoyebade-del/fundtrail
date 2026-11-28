import type { EmailMessage } from "./send";

/** Verification-code email. Inline styles only (email clients ignore stylesheets). */
export function verificationCodeEmail(to: string, code: string, purpose: "signin" | "signup"): EmailMessage {
  const action = purpose === "signup" ? "finish creating your FundTrail account" : "sign in to FundTrail";
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  const text = [
    `Your FundTrail code is ${spaced}`,
    "",
    `Enter it to ${action}. It expires in 10 minutes.`,
    "",
    "If you didn't try to sign in, you can ignore this email. Someone may have typed your address by mistake; your password is still needed to get in.",
  ].join("\n");

  const html = `<!doctype html>
<html><body style="margin:0;background:#FAFAF7;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#0B0D17">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAFAF7;padding:40px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #E7E7E2;border-radius:24px;padding:36px">
        <tr><td style="font-size:22px;font-weight:800;letter-spacing:-0.02em">FundTrail</td></tr>
        <tr><td style="padding-top:24px;font-size:17px;line-height:1.5;color:#3B3F4A">Enter this code to ${action}.</td></tr>
        <tr><td style="padding:22px 0">
          <div style="background:#0B0D17;color:#D4FF3A;border-radius:16px;padding:18px 0;text-align:center;font-family:'JetBrains Mono',Menlo,Consolas,monospace;font-size:36px;font-weight:700;letter-spacing:0.18em">${spaced}</div>
        </td></tr>
        <tr><td style="font-size:14px;line-height:1.55;color:#5B5F6B">It expires in 10 minutes. If you didn't try to sign in, you can ignore this email; your password is still needed to get in.</td></tr>
      </table>
      <p style="font-size:12px;color:#8A8E99;margin-top:18px">Sent to ${to} by FundTrail · Open giving, built on Stellar</p>
    </td></tr>
  </table>
</body></html>`;

  return { to, subject: `${spaced} is your FundTrail code`, html, text };
}
