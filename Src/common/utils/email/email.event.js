import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { otpTypeEnum } from "../../../enums/index.enum.js";
import * as redisService from "../../../DB/redis/redis.service.js";
import { compareHash, generateHash } from "../../security/hash.security.js";
import { sendEmail } from "../../service/email.service.js";
import { otpEmailTemplate } from "./email.template.js";
import { AppError } from "../error/error.handler.js";

export const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 60; // 1 minute cooldown between resends
export const OTP_MAX_REQUESTS_WINDOW = 5; // Max 5 OTP requests before temporary block
export const OTP_BLOCK_SECONDS = 10 * 60; // 10 minute block after max requests
export const OTP_MAX_VERIFY_ATTEMPTS = 5; // Max 5 wrong OTP guesses

export const emailEvent = new EventEmitter();

emailEvent.on(
    "sendOtpEmail",
    async ({ email, userName, otp, type = otpTypeEnum.confirmEmail }) => {
        try {
            const isConfirm = type === otpTypeEnum.confirmEmail;
            const subject = isConfirm
                ? "Sarahah - Confirm Your Email Address"
                : "Sarahah - Password Reset OTP";
            const description = isConfirm
                ? "Welcome to Sarahah! Enter this OTP code to confirm your email address and activate your account."
                : "We received a request to reset your Sarahah password. Enter this OTP code to set a new password.";

            const html = otpEmailTemplate({
                title: subject,
                subtitle: isConfirm
                    ? "صراحة - تفعيل البريد الإلكتروني"
                    : "صراحة - إعادة تعيين كلمة المرور",
                userName,
                otp,
                expiryMinutes: Math.floor(OTP_TTL_SECONDS / 60),
                description,
            });

            await sendEmail({
                to: email,
                subject,
                html,
                text: `${subject}: ${otp}`,
                meta: { otp, type },
            });
        } catch (error) {
            console.error("[EmailEvent] Background email send error:", error.message);
        }
    }
);

export const generateOtpCode = () => {
    return String(crypto.randomInt(100000, 1000000));
};

export const issueAndDispatchOtp = async ({
    email,
    userName = "User",
    type = otpTypeEnum.confirmEmail,
} = {}) => {
    const normalizedEmail = email.toLowerCase().trim();
    const blockKey = redisService.redisKeys.otpBlock({ email: normalizedEmail, type });
    const cooldownKey = redisService.redisKeys.otpCooldown({
        email: normalizedEmail,
        type,
    });
    const countKey = redisService.redisKeys.otpRequestCount({
        email: normalizedEmail,
        type,
    });
    const otpKey = redisService.redisKeys.otp({ email: normalizedEmail, type });
    const attemptsKey = redisService.redisKeys.otpVerifyAttempts({
        email: normalizedEmail,
        type,
    });

    // 1. Check temporary block for excessive OTP requests
    if (await redisService.exists(blockKey)) {
        const remainingBlock = await redisService.ttl(blockKey);
        throw new AppError(
            `Too many OTP requests. Please try again in ${remainingBlock} seconds`,
            429
        );
    }

    // 2. Check resend cooldown timer
    if (await redisService.exists(cooldownKey)) {
        const remainingCooldown = await redisService.ttl(cooldownKey);
        throw new AppError(
            `Please wait ${remainingCooldown} seconds before requesting another OTP`,
            429
        );
    }

    // 3. Increment request count window & block if threshold exceeded
    const requestCount = await redisService.incr(countKey);
    if (requestCount === 1) {
        await redisService.expire(countKey, OTP_BLOCK_SECONDS);
    }
    if (requestCount > OTP_MAX_REQUESTS_WINDOW) {
        await redisService.set({
            key: blockKey,
            value: "blocked",
            ttlSeconds: OTP_BLOCK_SECONDS,
        });
        await redisService.del(countKey);
        throw new AppError(
            `Maximum OTP resend limit reached. Blocked for ${Math.floor(
                OTP_BLOCK_SECONDS / 60
            )} minutes`,
            429
        );
    }

    // 4. Generate 6-digit OTP, hash it, and store in Redis with TTL
    const otp = generateOtpCode();
    const hashedOtp = await generateHash({ plainText: otp });

    await redisService.set({
        key: otpKey,
        value: hashedOtp,
        ttlSeconds: OTP_TTL_SECONDS,
    });
    await redisService.set({
        key: cooldownKey,
        value: "cooldown",
        ttlSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    });
    await redisService.del(attemptsKey);

    // 5. Emit background email event so API responds immediately
    emailEvent.emit("sendOtpEmail", {
        email: normalizedEmail,
        userName,
        otp,
        type,
    });

    return {
        expiresInSeconds: OTP_TTL_SECONDS,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    };
};

export const verifyStoredOtp = async ({
    email,
    otp,
    type = otpTypeEnum.confirmEmail,
} = {}) => {
    const normalizedEmail = email.toLowerCase().trim();
    const otpKey = redisService.redisKeys.otp({ email: normalizedEmail, type });
    const attemptsKey = redisService.redisKeys.otpVerifyAttempts({
        email: normalizedEmail,
        type,
    });
    const cooldownKey = redisService.redisKeys.otpCooldown({
        email: normalizedEmail,
        type,
    });
    const countKey = redisService.redisKeys.otpRequestCount({
        email: normalizedEmail,
        type,
    });

    const storedHashedOtp = await redisService.get(otpKey);
    if (!storedHashedOtp) {
        throw new AppError("OTP is expired or does not exist. Please request a new OTP", 400);
    }

    const attempts = await redisService.incr(attemptsKey);
    if (attempts === 1) {
        await redisService.expire(attemptsKey, OTP_TTL_SECONDS);
    }
    if (attempts > OTP_MAX_VERIFY_ATTEMPTS) {
        await redisService.del([otpKey, attemptsKey]);
        throw new AppError(
            "Maximum invalid OTP attempts exceeded. Please request a new OTP",
            429
        );
    }

    const isMatch = await compareHash({
        plainText: otp,
        cipherText: storedHashedOtp,
    });

    if (!isMatch) {
        throw new AppError("Invalid OTP code", 400);
    }

    // Cleanup OTP keys after successful verification
    await redisService.del([otpKey, attemptsKey, cooldownKey, countKey]);
    return true;
};
