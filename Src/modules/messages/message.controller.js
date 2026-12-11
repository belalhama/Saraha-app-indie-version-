import { Router } from "express";
import { authentication } from "../../common/middleware/authentication.middleware.js";
import { anonymousMessageLimiter } from "../../common/middleware/rateLimiter.middleware.js";
import { validation } from "../../common/middleware/validation.middleware.js";
import {
    fileValidationTypes,
    localFileUpload,
} from "../../common/utils/multer/local.multer.js";
import * as messageService from "./message.service.js";
import * as messageValidation from "./message.validation.js";

// Module 12: 10-Router_options.mp4 (mergeParams enables /users/:userId/messages)
const messageRouter = Router({
    mergeParams: true,
    caseSensitive: true,
    strict: false,
});

const uploadMessageImages = localFileUpload({
    customPath: "messages",
    allowedTypes: fileValidationTypes.image,
    maxSizeMB: 5,
}).array("attachments", 3);

// Public anonymous send via nested route: POST /users/:userId/messages
messageRouter.post(
    "/",
    anonymousMessageLimiter,
    uploadMessageImages,
    validation(messageValidation.sendAnonymousMessageSchema),
    messageService.createAnonymousMessage
);

// Public anonymous send via direct route: POST /messages/:receiverId
messageRouter.post(
    "/:receiverId",
    anonymousMessageLimiter,
    uploadMessageImages,
    validation(messageValidation.sendAnonymousMessageSchema),
    messageService.createAnonymousMessage
);

// Authenticated inbox: GET /messages OR GET /users/:userId/messages
messageRouter.get(
    "/",
    authentication(),
    validation(messageValidation.getMessagesSchema),
    messageService.getMessages
);

// Authenticated single message: GET /messages/:messageId
messageRouter.get(
    "/:messageId",
    authentication(),
    validation(messageValidation.messageIdParamSchema),
    messageService.getMessageById
);

// Authenticated delete message: DELETE /messages/:messageId
messageRouter.delete(
    "/:messageId",
    authentication(),
    validation(messageValidation.messageIdParamSchema),
    messageService.deleteMessage
);

export default messageRouter;
