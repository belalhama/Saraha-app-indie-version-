export const otpEmailTemplate = ({
    title = "Sarahah Verification Code",
    subtitle = "صراحة - كود التحقق الخاص بك",
    userName = "User",
    otp,
    expiryMinutes = 5,
    description = "Use the verification code below to complete your action.",
} = {}) => {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f7f9;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,0.07);">
          <tr>
            <td style="background:#1abc9c;padding:24px 32px;text-align:center;color:#ffffff;">
              <h1 style="margin:0;font-size:24px;letter-spacing:0.5px;">Sarahah | صراحة</h1>
              <p style="margin:6px 0 0;font-size:14px;opacity:0.92;">${subtitle}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;color:#2c3e50;">
              <h2 style="margin:0 0 12px;font-size:20px;">Hello ${userName},</h2>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#556575;">${description}</p>
              <div style="text-align:center;margin:24px 0;">
                <span style="display:inline-block;padding:14px 28px;font-size:28px;font-weight:700;letter-spacing:6px;color:#1abc9c;background:#e8f8f5;border:1px dashed #1abc9c;border-radius:8px;">
                  ${otp}
                </span>
              </div>
              <p style="margin:24px 0 0;font-size:13px;color:#7f8c8d;text-align:center;">
                This code expires in <strong>${expiryMinutes} minutes</strong>. If you did not request this code, please ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f9fbfc;padding:16px 32px;text-align:center;font-size:12px;color:#95a5a6;">
              &copy; ${new Date().getFullYear()} Sarahah Anonymous Messaging
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
