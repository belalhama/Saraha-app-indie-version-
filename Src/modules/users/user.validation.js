import Joi from "joi";
import { generalRules } from "../../common/utils/validation/general.rules.js";

export const shareProfileSchema = {
    params: Joi.object({
        userId: generalRules.id.required(),
    }),
};

export const updateProfileSchema = {
    body: Joi.object({
        fullName: generalRules.fullName,
        firstName: generalRules.firstName,
        lastName: generalRules.lastName,
        phone: generalRules.phone,
        age: generalRules.age,
        gender: generalRules.gender,
    }).min(1),
};

export const updatePasswordSchema = {
    body: Joi.object({
        oldPassword: Joi.string().required(),
        newPassword: generalRules.password
            .disallow(Joi.ref("oldPassword"))
            .required()
            .messages({
                "any.invalid": "newPassword must be different from oldPassword",
            }),
        confirmPassword: Joi.string()
            .valid(Joi.ref("newPassword"))
            .required()
            .messages({
                "any.only": "confirmPassword must match newPassword",
            }),
    }),
};

export const profilePictureSchema = {
    file: generalRules.file.required(),
};

export const coverPicturesSchema = {
    files: Joi.array().items(generalRules.file).min(1).max(4).required(),
};

export const profileMediaFieldsSchema = {
    files: Joi.object({
        profilePicture: Joi.array().items(generalRules.file).max(1).optional(),
        coverPictures: Joi.array().items(generalRules.file).max(4).optional(),
    })
        .or("profilePicture", "coverPictures")
        .required(),
};

export const freezeAccountSchema = {
    params: Joi.object({
        userId: generalRules.id.optional(),
    }),
};

export const restoreAccountSchema = {
    params: Joi.object({
        userId: generalRules.id.required(),
    }),
};
