import fs from "node:fs";
import path from "node:path";
import envConfig from "../../config/env.config.js";
import { providerEnum, roleEnum } from "../../enums/index.enum.js";
import * as dbService from "../../DB/db.service.js";
import userModel from "../../DB/models/user.models.js";
import messageModel from "../../DB/models/message.models.js";
import * as redisService from "../../DB/redis/redis.service.js";
import { decrypt, encrypt } from "../../common/security/encrypt.security.js";
import { compareHash, generateHash } from "../../common/security/hash.security.js";
import { AppError, asyncHandler } from "../../common/utils/error/error.handler.js";
import { successResponse } from "../../common/utils/response/success.response.js";

const removeLocalFileIfExists = (relativePath) => {
    if (!relativePath || relativePath.startsWith("http")) return;
    const absPath = path.resolve(relativePath);
    if (fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
    }
};

export const getProfile = asyncHandler(async (req, res) => {
    const user = req.user;
    const decryptedPhone = user.phone ? decrypt({ cipherText: user.phone }) : null;

    const totalMessagesReceived = await dbService.countDocuments({
        model: messageModel,
        filter: { receiverId: user._id },
    });

    return successResponse({
        res,
        status: 200,
        message: "Profile fetched successfully",
        data: {
            user: {
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                fullName: user.fullName,
                email: user.email,
                phone: decryptedPhone,
                age: user.age,
                gender: user.gender,
                role: user.role,
                provider: user.provider,
                isConfirmed: user.isConfirmed,
                profilePicture: user.profilePicture,
                coverPictures: user.coverPictures,
                profileViews: user.profileViews,
                totalMessagesReceived,
                shareProfileUrl: `${envConfig.APP_URL}/users/share-profile/${user._id}`,
                sendAnonymousMessageUrl: `${envConfig.APP_URL}/users/${user._id}/messages`,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt,
            },
        },
    });
});

export const shareProfile = asyncHandler(async (req, res) => {
    const { userId } = req.params;

    const user = await dbService.findOneAndUpdate({
        model: userModel,
        filter: {
            _id: userId,
            isConfirmed: true,
            deletedAt: null,
        },
        data: { $inc: { profileViews: 1 } },
        select:
            "firstName lastName gender profilePicture coverPictures profileViews createdAt",
    });

    if (!user) {
        throw new AppError("Public user profile not found", 404);
    }

    return successResponse({
        res,
        status: 200,
        message: "Public profile fetched successfully",
        data: {
            profile: {
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                fullName: user.fullName,
                gender: user.gender,
                profilePicture: user.profilePicture,
                coverPictures: user.coverPictures,
                profileViews: user.profileViews,
                sendAnonymousMessageEndpoint: `/users/${user._id}/messages`,
            },
        },
    });
});

export const updateProfile = asyncHandler(async (req, res) => {
    const { fullName, firstName, lastName, phone, age, gender } = req.body;

    const updateData = {};
    if (fullName) {
        const parts = fullName.trim().split(/\s+/);
        updateData.firstName = parts[0];
        updateData.lastName = parts.slice(1).join(" ") || parts[0];
    } else {
        if (firstName !== undefined) updateData.firstName = firstName;
        if (lastName !== undefined) updateData.lastName = lastName;
    }

    if (phone !== undefined) {
        updateData.phone = encrypt({ plainText: phone });
    }
    if (age !== undefined) updateData.age = age;
    if (gender !== undefined) updateData.gender = gender;

    const updatedUser = await dbService.findByIdAndUpdate({
        model: userModel,
        id: req.user._id,
        data: updateData,
        select: "-password",
    });

    await redisService.del(
        redisService.redisKeys.userProfileCache({ userId: req.user._id })
    );

    const userObj = updatedUser.toObject();
    userObj.phone = updatedUser.phone
        ? decrypt({ cipherText: updatedUser.phone })
        : null;

    return successResponse({
        res,
        status: 200,
        message: "Profile updated successfully",
        data: { user: userObj },
    });
});

export const updatePassword = asyncHandler(async (req, res) => {
    const { oldPassword, newPassword } = req.body;

    if (req.user.provider !== providerEnum.system) {
        throw new AppError(
            "Password cannot be updated for Google Sign-In accounts",
            400
        );
    }

    const isOldValid = await compareHash({
        plainText: oldPassword,
        cipherText: req.user.password,
    });
    if (!isOldValid) {
        throw new AppError("Current password is incorrect", 400);
    }

    const hashedNewPassword = await generateHash({ plainText: newPassword });

    await dbService.findByIdAndUpdate({
        model: userModel,
        id: req.user._id,
        data: {
            password: hashedNewPassword,
            changeCredentialTime: new Date(),
        },
    });

    return successResponse({
        res,
        status: 200,
        message: "Password updated successfully. Please sign in again",
    });
});

export const uploadProfilePicture = asyncHandler(async (req, res) => {
    if (!req.file?.finalPath) {
        throw new AppError("Profile picture file is required", 400);
    }

    if (req.user.profilePicture) {
        removeLocalFileIfExists(req.user.profilePicture);
    }

    const updatedUser = await dbService.findByIdAndUpdate({
        model: userModel,
        id: req.user._id,
        data: { profilePicture: req.file.finalPath },
        select: "firstName lastName profilePicture",
    });

    return successResponse({
        res,
        status: 200,
        message: "Profile picture uploaded successfully",
        data: {
            profilePicture: updatedUser.profilePicture,
        },
    });
});

export const uploadCoverPictures = asyncHandler(async (req, res) => {
    if (!Array.isArray(req.files) || req.files.length === 0) {
        throw new AppError("At least one cover picture is required", 400);
    }

    for (const oldPath of req.user.coverPictures || []) {
        removeLocalFileIfExists(oldPath);
    }

    const newCoverPaths = req.files.map((file) => file.finalPath);

    const updatedUser = await dbService.findByIdAndUpdate({
        model: userModel,
        id: req.user._id,
        data: { coverPictures: newCoverPaths },
        select: "firstName lastName coverPictures",
    });

    return successResponse({
        res,
        status: 200,
        message: "Cover pictures uploaded successfully",
        data: {
            coverPictures: updatedUser.coverPictures,
        },
    });
});

export const uploadProfileMediaFields = asyncHandler(async (req, res) => {
    const updateData = {};

    if (req.files?.profilePicture?.[0]) {
        if (req.user.profilePicture) {
            removeLocalFileIfExists(req.user.profilePicture);
        }
        updateData.profilePicture = req.files.profilePicture[0].finalPath;
    }

    if (req.files?.coverPictures?.length) {
        for (const oldPath of req.user.coverPictures || []) {
            removeLocalFileIfExists(oldPath);
        }
        updateData.coverPictures = req.files.coverPictures.map((f) => f.finalPath);
    }

    const updatedUser = await dbService.findByIdAndUpdate({
        model: userModel,
        id: req.user._id,
        data: updateData,
        select: "firstName lastName profilePicture coverPictures",
    });

    return successResponse({
        res,
        status: 200,
        message: "Profile media updated successfully",
        data: {
            profilePicture: updatedUser.profilePicture,
            coverPictures: updatedUser.coverPictures,
        },
    });
});

export const freezeAccount = asyncHandler(async (req, res) => {
    const targetUserId = req.params.userId || req.user._id;

    if (
        String(targetUserId) !== String(req.user._id) &&
        req.user.role !== roleEnum.admin
    ) {
        throw new AppError("Forbidden: you can only freeze your own account", 403);
    }

    const targetUser = await dbService.findOne({
        model: userModel,
        filter: { _id: targetUserId, deletedAt: null },
    });

    if (!targetUser) {
        throw new AppError("Active account not found", 404);
    }

    if (
        targetUser.role === roleEnum.admin &&
        String(targetUser._id) !== String(req.user._id)
    ) {
        throw new AppError("Cannot freeze another admin account", 403);
    }

    await dbService.findByIdAndUpdate({
        model: userModel,
        id: targetUser._id,
        data: {
            deletedAt: new Date(),
            deletedBy: req.user._id,
            changeCredentialTime: new Date(),
        },
    });

    return successResponse({
        res,
        status: 200,
        message: "Account frozen successfully",
    });
});

export const restoreAccount = asyncHandler(async (req, res) => {
    const { userId } = req.params;

    const frozenUser = await dbService.findOne({
        model: userModel,
        filter: {
            _id: userId,
            deletedAt: { $ne: null },
        },
    });

    if (!frozenUser) {
        throw new AppError("Frozen account not found", 404);
    }

    await dbService.findByIdAndUpdate({
        model: userModel,
        id: frozenUser._id,
        data: {
            deletedAt: null,
            deletedBy: null,
        },
    });

    return successResponse({
        res,
        status: 200,
        message: "Account restored successfully",
    });
});
