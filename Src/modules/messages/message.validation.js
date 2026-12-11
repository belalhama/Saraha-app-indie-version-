import Joi from "joi";
import { generalRules } from "../../common/utils/validation/general.rules.js";

export const sendAnonymousMessageSchema = {
    params: Joi.object({
        receiverId: generalRules.id,
        userId: generalRules.id,
    })
        .or("receiverId", "userId")
        .required(),
    body: Joi.object({
        content: Joi.string().trim().min(2).max(2000).optional(),
    }),
    files: Joi.array().items(generalRules.file).max(3).optional(),
};

export const getMessagesSchema = {
    params: Joi.object({
        userId: generalRules.id.optional(),
    }),
    query: Joi.object({
        page: Joi.number().integer().min(1).default(1),
        limit: Joi.number().integer().min(1).max(100).default(20),
    }),
};

export const messageIdParamSchema = {
    params: Joi.object({
        userId: generalRules.id.optional(),
        messageId: generalRules.id.required(),
    }),
};
