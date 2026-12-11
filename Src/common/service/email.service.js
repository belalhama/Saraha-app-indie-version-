import nodemailer from "nodemailer";
import envConfig from "../../config/env.config.js";

let transporter = null;

const getTransporter = () => {
    if (transporter) return transporter;
    if (!envConfig.EMAIL_USER || !envConfig.EMAIL_PASS) {
        return null;
    }
    transporter = nodemailer.createTransport({
        host: envConfig.EMAIL_HOST,
        port: envConfig.EMAIL_PORT,
        secure: envConfig.EMAIL_SECURE,
        auth: {
            user: envConfig.EMAIL_USER,
            pass: envConfig.EMAIL_PASS,
        },
    });
    return transporter;
};

export const sendEmail = async ({
    to,
    subject,
    html,
    text = "",
    attachments = [],
    meta = {},
} = {}) => {
    const activeTransporter = getTransporter();

    if (!activeTransporter) {
        console.log(
            [
                "\n========================================================",
                "[Email Dev Fallback] SMTP credentials not set in .env",
                `To      : ${to}`,
                `Subject : ${subject}`,
                meta?.otp ? `OTP Code: ${meta.otp}` : null,
                meta?.type ? `OTP Type: ${meta.type}` : null,
                "========================================================\n",
            ]
                .filter(Boolean)
                .join("\n")
        );
        return { accepted: [to], fallback: true };
    }

    try {
        const info = await activeTransporter.sendMail({
            from: envConfig.EMAIL_FROM,
            to,
            subject,
            text,
            html,
            attachments,
        });
        return info;
    } catch (error) {
        console.error("[Email] Failed to send via SMTP:", error.message);
        if (envConfig.NODE_ENV === "development" && meta?.otp) {
            console.log(
                `[Email Dev Fallback after SMTP error] To: ${to} | OTP: ${meta.otp}`
            );
        }
        throw error;
    }
};
