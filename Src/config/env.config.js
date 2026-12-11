import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(".env") });

export const envConfig = {
    NODE_ENV: process.env.NODE_ENV || "development",
    PORT: process.env.PORT !== undefined ? Number(process.env.PORT) : 3000,
    APP_URL: process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`,

    DB_URI: process.env.DB_URI || "mongodb://127.0.0.1:27017/Sara7a_App",
    REDIS_URL: process.env.REDIS_URL || "redis://127.0.0.1:6379",

    SALT_ROUNDS: Number(process.env.SALT_ROUNDS) || 10,
    ENCRYPTION_SECRET_KEY:
        process.env.ENCRYPTION_SECRET_KEY || "sara7a_super_secret_aes_encryption_key_2026",

    USER_ACCESS_TOKEN_SECRET:
        process.env.USER_ACCESS_TOKEN_SECRET || "sara7a_user_access_jwt_secret_2026",
    USER_REFRESH_TOKEN_SECRET:
        process.env.USER_REFRESH_TOKEN_SECRET || "sara7a_user_refresh_jwt_secret_2026",
    ADMIN_ACCESS_TOKEN_SECRET:
        process.env.ADMIN_ACCESS_TOKEN_SECRET || "sara7a_admin_access_jwt_secret_2026",
    ADMIN_REFRESH_TOKEN_SECRET:
        process.env.ADMIN_REFRESH_TOKEN_SECRET || "sara7a_admin_refresh_jwt_secret_2026",
    ACCESS_TOKEN_EXPIRES_IN: process.env.ACCESS_TOKEN_EXPIRES_IN || "1h",
    REFRESH_TOKEN_EXPIRES_IN: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",

    EMAIL_HOST: process.env.EMAIL_HOST || "smtp.gmail.com",
    EMAIL_PORT: Number(process.env.EMAIL_PORT) || 587,
    EMAIL_SECURE: process.env.EMAIL_SECURE === "true",
    EMAIL_USER: process.env.EMAIL_USER || "",
    EMAIL_PASS: process.env.EMAIL_PASS || "",
    EMAIL_FROM: process.env.EMAIL_FROM || "Sarahah App <no-reply@sarahah.local>",

    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",
    GOOGLE_REDIRECT_URI:
        process.env.GOOGLE_REDIRECT_URI ||
        `http://localhost:${process.env.PORT || 3000}/auth/google/callback`,

    CORS_ORIGINS: process.env.CORS_ORIGINS
        ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
        : ["*"],
};

export default envConfig;
