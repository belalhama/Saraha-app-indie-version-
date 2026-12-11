import envConfig from "../../config/env.config.js";
import {
    logoutFlagEnum,
    otpTypeEnum,
    providerEnum,
} from "../../enums/index.enum.js";
import * as dbService from "../../DB/db.service.js";
import userModel from "../../DB/models/user.models.js";
import revokeTokenModel from "../../DB/models/revokeToken.models.js";
import * as redisService from "../../DB/redis/redis.service.js";
import { compareHash, generateHash } from "../../common/security/hash.security.js";
import { encrypt } from "../../common/security/encrypt.security.js";
import {
    generateGoogleSignInUrl,
    verifyGoogleAuthorizationCode,
    verifyGoogleIdToken,
} from "../../common/service/google.service.js";
import { AppError, asyncHandler } from "../../common/utils/error/error.handler.js";
import { successResponse } from "../../common/utils/response/success.response.js";
import { generateAuthTokens } from "../../common/utils/token/token.js";
import {
    issueAndDispatchOtp,
    verifyStoredOtp,
} from "../../common/utils/email/email.event.js";

export const signUp = asyncHandler(async (req, res) => {
    const { fullName, firstName, lastName, email, password, phone, age, gender } =
        req.body;

    const existingUser = await dbService.findOne({
        model: userModel,
        filter: { email },
    });
    if (existingUser) {
        throw new AppError("Email is already registered", 409);
    }

    const hashedPassword = await generateHash({ plainText: password });
    const encryptedPhone = phone ? encrypt({ plainText: phone }) : null;

    const userPayload = {
        email,
        password: hashedPassword,
        phone: encryptedPhone,
        age,
        gender,
        provider: providerEnum.system,
        isConfirmed: false,
    };

    if (fullName) {
        userPayload.fullName = fullName;
    } else {
        userPayload.firstName = firstName;
        userPayload.lastName = lastName;
    }

    const user = await dbService.create({
        model: userModel,
        data: userPayload,
    });

    const otpMeta = await issueAndDispatchOtp({
        email: user.email,
        userName: user.fullName,
        type: otpTypeEnum.confirmEmail,
    });

    return successResponse({
        res,
        status: 201,
        message: "Account created successfully. Please check your email for the OTP code",
        data: {
            user: {
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                fullName: user.fullName,
                email: user.email,
                gender: user.gender,
                role: user.role,
                isConfirmed: user.isConfirmed,
            },
            otp: otpMeta,
        },
    });
});

export const confirmEmail = asyncHandler(async (req, res) => {
    const { email, otp } = req.body;

    const user = await dbService.findOne({
        model: userModel,
        filter: { email },
    });
    if (!user) {
        throw new AppError("Account not found", 404);
    }
    if (user.isConfirmed) {
        throw new AppError("Email is already confirmed", 400);
    }

    await verifyStoredOtp({
        email: user.email,
        otp,
        type: otpTypeEnum.confirmEmail,
    });

    await dbService.findByIdAndUpdate({
        model: userModel,
        id: user._id,
        data: { isConfirmed: true },
    });

    return successResponse({
        res,
        status: 200,
        message: "Email confirmed successfully. You can now sign in",
    });
});

export const resendOtp = asyncHandler(async (req, res) => {
    const { email, type = otpTypeEnum.confirmEmail } = req.body;

    const user = await dbService.findOne({
        model: userModel,
        filter: { email },
    });
    if (!user) {
        throw new AppError("Account not found", 404);
    }
    if (user.provider !== providerEnum.system) {
        throw new AppError(
            "This account uses Google Sign-In and does not use OTP verification",
            400
        );
    }

    if (type === otpTypeEnum.confirmEmail && user.isConfirmed) {
        throw new AppError("Email is already confirmed", 400);
    }
    if (type === otpTypeEnum.forgetPassword && !user.isConfirmed) {
        throw new AppError("Please confirm your email address first", 400);
    }

    const otpMeta = await issueAndDispatchOtp({
        email: user.email,
        userName: user.fullName,
        type,
    });

    return successResponse({
        res,
        status: 200,
        message: "A new OTP has been sent to your email",
        data: otpMeta,
    });
});

export const signIn = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await dbService.findOne({
        model: userModel,
        filter: { email },
    });
    if (!user) {
        throw new AppError("Invalid email or password", 401);
    }

    if (!user.password) {
        throw new AppError(
            "This account was created with Google Sign-In. Please sign in with Google",
            400
        );
    }

    if (user.deletedAt) {
        throw new AppError("This account is frozen. Contact support to restore it", 403);
    }

    const isPasswordValid = await compareHash({
        plainText: password,
        cipherText: user.password,
    });
    if (!isPasswordValid) {
        throw new AppError("Invalid email or password", 401);
    }

    if (!user.isConfirmed) {
        throw new AppError(
            "Please confirm your email address with the OTP before signing in",
            403
        );
    }

    const tokens = generateAuthTokens({ user });

    return successResponse({
        res,
        status: 200,
        message: "Signed in successfully",
        data: tokens,
    });
});

const findOrCreateGoogleUser = async (payload) => {
    const email = payload.email.toLowerCase().trim();
    let isNewUser = false;

    let user = await dbService.findOne({
        model: userModel,
        filter: { email },
    });

    if (user) {
        if (user.deletedAt) {
            throw new AppError("This account is frozen", 403);
        }

        // Allow Google Sign-In as an alternative sign-in option for existing accounts with the same verified email
        const updates = {};
        if (!user.isConfirmed) updates.isConfirmed = true;
        if (!user.profilePicture && payload.picture) {
            updates.profilePicture = payload.picture;
        }
        if (Object.keys(updates).length > 0) {
            user = await dbService.findByIdAndUpdate({
                model: userModel,
                id: user._id,
                data: updates,
            });
        }
    } else {
        isNewUser = true;
        user = await dbService.create({
            model: userModel,
            data: {
                firstName:
                    payload.given_name || payload.name?.split(" ")[0] || "Google",
                lastName:
                    payload.family_name ||
                    payload.name?.split(" ").slice(1).join(" ") ||
                    "User",
                email,
                provider: providerEnum.google,
                isConfirmed: true,
                profilePicture: payload.picture || null,
            },
        });
    }

    const tokens = generateAuthTokens({ user });
    return {
        isNewUser,
        user: {
            _id: user._id,
            fullName: user.fullName,
            email: user.email,
            provider: user.provider,
            role: user.role,
            profilePicture: user.profilePicture,
        },
        ...tokens,
    };
};

export const signInWithGoogle = asyncHandler(async (req, res) => {
    const token = req.body.idToken || req.body.credential;
    const payload = await verifyGoogleIdToken(token);
    const authResult = await findOrCreateGoogleUser(payload);

    return successResponse({
        res,
        status: authResult.isNewUser ? 201 : 200,
        message: authResult.isNewUser
            ? "Account created and signed in with Google successfully"
            : "Signed in with Google successfully",
        data: authResult,
    });
});

export const loginWithGoogle = signInWithGoogle;

export const googleOAuthRedirect = asyncHandler(async (req, res) => {
    const authUrl = generateGoogleSignInUrl();
    if (req.query.format === "json") {
        return successResponse({
            res,
            status: 200,
            message: "Google OAuth Sign-In URL generated",
            data: { authUrl },
        });
    }
    return res.redirect(authUrl);
});

export const googleOAuthCallback = asyncHandler(async (req, res) => {
    const { code } = req.query;
    const payload = await verifyGoogleAuthorizationCode(code);
    const authResult = await findOrCreateGoogleUser(payload);

    return successResponse({
        res,
        status: authResult.isNewUser ? 201 : 200,
        message: "Signed in with Google OAuth successfully",
        data: authResult,
    });
});

export const googleSignInTestPage = (req, res) => {
    const clientId = envConfig.GOOGLE_CLIENT_ID;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Sarahah - Sign in with Google</title>
  <script src="https://accounts.google.com/gsi/client" async defer></script>
  <style>
    body { font-family: system-ui, sans-serif; background:#f4f7f9; display:flex; justify-content:center; align-items:center; min-height:100vh; margin:0; }
    .card { background:#fff; padding:32px; border-radius:12px; box-shadow:0 6px 24px rgba(0,0,0,0.08); max-width:520px; width:100%; text-align:center; }
    h1 { color:#1abc9c; margin-top:0; }
    pre { text-align:left; background:#1e293b; color:#e2e8f0; padding:14px; border-radius:8px; overflow-x:auto; font-size:12px; display:none; }
    .warn { background:#fff3cd; color:#856404; padding:12px; border-radius:8px; font-size:14px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Sarahah | صراحة</h1>
    <p>Sign in with your Google Account</p>
    ${
        clientId
            ? `<div id="g_id_onload"
                   data-client_id="${clientId}"
                   data-callback="handleGoogleCredential"
                   data-auto_prompt="false"></div>
               <div style="display:flex;justify-content:center;margin:20px 0;">
                 <div class="g_id_signin" data-type="standard" data-size="large" data-theme="outline" data-text="signin_with" data-shape="rectangular"></div>
               </div>`
            : `<div class="warn">Set <code>GOOGLE_CLIENT_ID</code> in your <code>.env</code> file and restart the server to render the Google Sign-In button.</div>`
    }
    <pre id="output"></pre>
  </div>
  <script>
    async function handleGoogleCredential(response) {
      const out = document.getElementById("output");
      out.style.display = "block";
      out.textContent = "Verifying Google idToken with backend...";
      const res = await fetch("/auth/google-signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: response.credential })
      });
      const data = await res.json();
      out.textContent = JSON.stringify(data, null, 2);
    }
  </script>
</body>
</html>`);
};

export const refreshToken = asyncHandler(async (req, res) => {
    const tokens = generateAuthTokens({ user: req.user });

    return successResponse({
        res,
        status: 200,
        message: "Tokens refreshed successfully",
        data: tokens,
    });
});

export const forgetPassword = asyncHandler(async (req, res) => {
    const { email } = req.body;

    const user = await dbService.findOne({
        model: userModel,
        filter: { email },
    });
    if (!user) {
        throw new AppError("Account not found", 404);
    }
    if (user.provider !== providerEnum.system) {
        throw new AppError(
            "Password reset is not available for Google Sign-In accounts",
            400
        );
    }
    if (!user.isConfirmed) {
        throw new AppError("Please confirm your email address first", 403);
    }
    if (user.deletedAt) {
        throw new AppError("This account is frozen", 403);
    }

    const otpMeta = await issueAndDispatchOtp({
        email: user.email,
        userName: user.fullName,
        type: otpTypeEnum.forgetPassword,
    });

    return successResponse({
        res,
        status: 200,
        message: "Password reset OTP has been sent to your email",
        data: otpMeta,
    });
});

export const resetPassword = asyncHandler(async (req, res) => {
    const { email, otp, newPassword } = req.body;

    const user = await dbService.findOne({
        model: userModel,
        filter: { email },
    });
    if (!user) {
        throw new AppError("Account not found", 404);
    }
    if (user.provider !== providerEnum.system) {
        throw new AppError(
            "Password reset is not available for Google Sign-In accounts",
            400
        );
    }

    await verifyStoredOtp({
        email: user.email,
        otp,
        type: otpTypeEnum.forgetPassword,
    });

    const isSameAsOld = await compareHash({
        plainText: newPassword,
        cipherText: user.password,
    });
    if (isSameAsOld) {
        throw new AppError("New password cannot be the same as the current password", 400);
    }

    const hashedPassword = await generateHash({ plainText: newPassword });

    await dbService.findByIdAndUpdate({
        model: userModel,
        id: user._id,
        data: {
            password: hashedPassword,
            changeCredentialTime: new Date(),
        },
    });

    return successResponse({
        res,
        status: 200,
        message: "Password reset successfully. Please sign in with your new password",
    });
});

export const logout = asyncHandler(async (req, res) => {
    const { flag = logoutFlagEnum.current } = req.body || {};

    if (flag === logoutFlagEnum.all) {
        await dbService.findByIdAndUpdate({
            model: userModel,
            id: req.user._id,
            data: { changeCredentialTime: new Date() },
        });
        await redisService.del(
            redisService.redisKeys.userProfileCache({ userId: req.user._id })
        );

        return successResponse({
            res,
            status: 200,
            message: "Logged out from all devices successfully",
        });
    }

    // Single-device logout: revoke current token jti in MongoDB + Redis cache
    const { jti, exp } = req.decoded;
    if (jti) {
        const expiresAt = exp
            ? new Date(exp * 1000)
            : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const remainingSeconds = Math.max(
            1,
            Math.ceil((expiresAt.getTime() - Date.now()) / 1000)
        );

        await dbService.findOneAndUpdate({
            model: revokeTokenModel,
            filter: { tokenId: jti },
            data: {
                tokenId: jti,
                userId: req.user._id,
                expiresAt,
            },
            options: { upsert: true, returnDocument: "after" },
        });

        await redisService.set({
            key: redisService.redisKeys.revokeToken({
                userId: req.user._id,
                jti,
            }),
            value: "revoked",
            ttlSeconds: remainingSeconds,
        });
    }

    return successResponse({
        res,
        status: 200,
        message: "Logged out from current device successfully",
    });
});
