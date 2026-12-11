import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import envConfig from "../../../config/env.config.js";
import {
    roleEnum,
    signaturePrefixEnum,
    tokenTypeEnum,
} from "../../../enums/index.enum.js";
import * as dbService from "../../../DB/db.service.js";
import userModel from "../../../DB/models/user.models.js";
import revokeTokenModel from "../../../DB/models/revokeToken.models.js";
import * as redisService from "../../../DB/redis/redis.service.js";
import { AppError } from "../error/error.handler.js";

export const getSignatures = (role = roleEnum.user) => {
    if (role === roleEnum.admin) {
        return {
            accessSignature: envConfig.ADMIN_ACCESS_TOKEN_SECRET,
            refreshSignature: envConfig.ADMIN_REFRESH_TOKEN_SECRET,
            prefix: signaturePrefixEnum.admin,
        };
    }
    return {
        accessSignature: envConfig.USER_ACCESS_TOKEN_SECRET,
        refreshSignature: envConfig.USER_REFRESH_TOKEN_SECRET,
        prefix: signaturePrefixEnum.user,
    };
};

export const generateToken = ({ payload = {}, secretKey, options = {} } = {}) => {
    return jwt.sign(payload, secretKey, options);
};

export const verifyToken = ({ token, secretKey } = {}) => {
    return jwt.verify(token, secretKey);
};

export const generateAuthTokens = ({ user }) => {
    const { accessSignature, refreshSignature, prefix } = getSignatures(user.role);
    const jti = crypto.randomUUID();

    const basePayload = {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
    };

    const accessToken = generateToken({
        payload: { ...basePayload, tokenType: tokenTypeEnum.access },
        secretKey: accessSignature,
        options: {
            expiresIn: envConfig.ACCESS_TOKEN_EXPIRES_IN,
            jwtid: jti,
        },
    });

    const refreshToken = generateToken({
        payload: { ...basePayload, tokenType: tokenTypeEnum.refresh },
        secretKey: refreshSignature,
        options: {
            expiresIn: envConfig.REFRESH_TOKEN_EXPIRES_IN,
            jwtid: jti,
        },
    });

    return {
        tokenPrefix: prefix,
        accessToken,
        refreshToken,
        jti,
    };
};

export const decodeAndVerifyToken = async ({
    authorization,
    tokenType = tokenTypeEnum.access,
} = {}) => {
    if (!authorization || typeof authorization !== "string") {
        throw new AppError("Authorization header is required", 401);
    }

    const parts = authorization.trim().split(/\s+/);
    if (parts.length !== 2) {
        throw new AppError(
            "Invalid authorization format. Expected 'Bearer <token>' or 'System <token>'",
            401
        );
    }

    const [prefix, token] = parts;
    let decoded = null;

    if (prefix === signaturePrefixEnum.admin) {
        const { accessSignature, refreshSignature } = getSignatures(roleEnum.admin);
        const secret =
            tokenType === tokenTypeEnum.refresh ? refreshSignature : accessSignature;
        decoded = verifyToken({ token, secretKey: secret });
    } else if (prefix === signaturePrefixEnum.user) {
        const userSigs = getSignatures(roleEnum.user);
        const primarySecret =
            tokenType === tokenTypeEnum.refresh
                ? userSigs.refreshSignature
                : userSigs.accessSignature;
        try {
            decoded = verifyToken({ token, secretKey: primarySecret });
        } catch (err) {
            // Allow standard 'Bearer <adminToken>' clients (e.g. Postman Bearer tab) as well
            if (err.name === "JsonWebTokenError") {
                const adminSigs = getSignatures(roleEnum.admin);
                const fallbackSecret =
                    tokenType === tokenTypeEnum.refresh
                        ? adminSigs.refreshSignature
                        : adminSigs.accessSignature;
                decoded = verifyToken({ token, secretKey: fallbackSecret });
            } else {
                throw err;
            }
        }
    } else {
        throw new AppError("Invalid token prefix. Use 'Bearer' or 'System'", 401);
    }

    if (!decoded?.id) {
        throw new AppError("Invalid token payload", 401);
    }

    if (decoded.tokenType && decoded.tokenType !== tokenType) {
        throw new AppError(
            `Expected a ${tokenType} token, but received a ${decoded.tokenType} token`,
            401
        );
    }

    // 1. Check token revocation (Redis cache first, then MongoDB RevokeToken collection)
    if (decoded.jti) {
        const redisRevokeKey = redisService.redisKeys.revokeToken({
            userId: decoded.id,
            jti: decoded.jti,
        });
        const cachedRevoked = await redisService.exists(redisRevokeKey);
        if (cachedRevoked) {
            throw new AppError("Token has been revoked. Please sign in again", 401);
        }

        const dbRevoked = await dbService.findOne({
            model: revokeTokenModel,
            filter: { tokenId: decoded.jti },
        });
        if (dbRevoked) {
            const remainingTtl = decoded.exp
                ? Math.max(1, decoded.exp - Math.floor(Date.now() / 1000))
                : 3600;
            await redisService.set({
                key: redisRevokeKey,
                value: "revoked",
                ttlSeconds: remainingTtl,
            });
            throw new AppError("Token has been revoked. Please sign in again", 401);
        }
    }

    // 2. Fetch user & verify status
    const user = await dbService.findById({
        model: userModel,
        id: decoded.id,
    });

    if (!user) {
        throw new AppError("User belonging to this token no longer exists", 401);
    }

    if (user.deletedAt) {
        throw new AppError("This account is frozen or deactivated", 403);
    }

    if (!user.isConfirmed) {
        throw new AppError("Please confirm your email address first", 403);
    }

    // 3. Check global logout / password change invalidation (changeCredentialTime)
    if (user.changeCredentialTime && decoded.iat) {
        const changedTimestampSec = Math.floor(
            new Date(user.changeCredentialTime).getTime() / 1000
        );
        if (changedTimestampSec > decoded.iat) {
            throw new AppError(
                "Session expired due to password change or logout from all devices. Please sign in again",
                401
            );
        }
    }

    return { user, decoded };
};
