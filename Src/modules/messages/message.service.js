import fs from "node:fs";
import path from "node:path";
import { roleEnum } from "../../enums/index.enum.js";
import * as dbService from "../../DB/db.service.js";
import messageModel from "../../DB/models/message.models.js";
import userModel from "../../DB/models/user.models.js";
import { AppError, asyncHandler } from "../../common/utils/error/error.handler.js";
import { successResponse } from "../../common/utils/response/success.response.js";

export const createAnonymousMessage = asyncHandler(async (req, res) => {
    const targetReceiverId = req.params.receiverId || req.params.userId;
    const content = req.body?.content?.trim();
    const attachments = Array.isArray(req.files)
        ? req.files.map((file) => file.finalPath)
        : [];

    if (!content && attachments.length === 0) {
        throw new AppError(
            "Anonymous message must contain text content or at least one image attachment",
            400
        );
    }

    // Ensure target receiver exists, is confirmed, and is active
    const receiver = await dbService.findOne({
        model: userModel,
        filter: {
            _id: targetReceiverId,
            isConfirmed: true,
            deletedAt: null,
        },
        select: "_id firstName lastName",
    });

    if (!receiver) {
        // Cleanup any uploaded files if receiver is invalid
        for (const relPath of attachments) {
            const absPath = path.resolve(relPath);
            if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
        }
        throw new AppError("Recipient user not found or cannot receive messages", 404);
    }

    // Store strictly anonymous message (no senderId, IP, or user token stored)
    const message = await dbService.create({
        model: messageModel,
        data: {
            content: content || undefined,
            attachments,
            receiverId: receiver._id,
        },
    });

    return successResponse({
        res,
        status: 201,
        message: "Your anonymous message has been delivered",
        data: {
            message: {
                _id: message._id,
                content: message.content,
                attachments: message.attachments,
                receiverId: message.receiverId,
                createdAt: message.createdAt,
            },
        },
    });
});

export const getMessages = asyncHandler(async (req, res) => {
    const requestedUserId = req.params.userId;

    if (
        requestedUserId &&
        String(requestedUserId) !== String(req.user._id) &&
        req.user.role !== roleEnum.admin
    ) {
        throw new AppError("Forbidden: you can only view your own received messages", 403);
    }

    const targetUserId = requestedUserId || req.user._id;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter = { receiverId: targetUserId };

    const [messages, totalMessages] = await Promise.all([
        dbService.find({
            model: messageModel,
            filter,
            skip,
            limit,
            sort: { createdAt: -1 },
        }),
        dbService.countDocuments({
            model: messageModel,
            filter,
        }),
    ]);

    return successResponse({
        res,
        status: 200,
        message: "Messages fetched successfully",
        data: {
            pagination: {
                page,
                limit,
                totalMessages,
                totalPages: Math.ceil(totalMessages / limit) || 1,
            },
            messages,
        },
    });
});

export const getMessageById = asyncHandler(async (req, res) => {
    const { messageId, userId } = req.params;

    if (
        userId &&
        String(userId) !== String(req.user._id) &&
        req.user.role !== roleEnum.admin
    ) {
        throw new AppError("Forbidden: you can only view your own received messages", 403);
    }

    const filter =
        req.user.role === roleEnum.admin
            ? { _id: messageId }
            : { _id: messageId, receiverId: req.user._id };

    const message = await dbService.findOne({
        model: messageModel,
        filter,
        populate: [
            {
                path: "receiverId",
                select: "firstName lastName email profilePicture",
            },
        ],
    });

    if (!message) {
        throw new AppError("Message not found", 404);
    }

    return successResponse({
        res,
        status: 200,
        message: "Message fetched successfully",
        data: { message },
    });
});

export const deleteMessage = asyncHandler(async (req, res) => {
    const { messageId, userId } = req.params;

    if (
        userId &&
        String(userId) !== String(req.user._id) &&
        req.user.role !== roleEnum.admin
    ) {
        throw new AppError("Forbidden: you can only delete your own received messages", 403);
    }

    const filter =
        req.user.role === roleEnum.admin
            ? { _id: messageId }
            : { _id: messageId, receiverId: req.user._id };

    const deletedMessage = await dbService.findOneAndDelete({
        model: messageModel,
        filter,
    });

    if (!deletedMessage) {
        throw new AppError("Message not found", 404);
    }

    // Cleanup local attachment files if present
    if (Array.isArray(deletedMessage.attachments)) {
        for (const relPath of deletedMessage.attachments) {
            const absPath = path.resolve(relPath);
            if (fs.existsSync(absPath)) {
                fs.unlinkSync(absPath);
            }
        }
    }

    return successResponse({
        res,
        status: 200,
        message: "Message deleted successfully",
    });
});
