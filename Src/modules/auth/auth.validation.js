import Joi from "joi";
import { logoutFlagEnum, otpTypeEnum } from "../../enums/index.enum.js";
import { generalRules } from "../../common/utils/validation/general.rules.js";

export const signUpSchema = {
    body: Joi.object({
        fullName: generalRules.fullName,
        firstName: generalRules.firstName,
        lastName: generalRules.lastName,
        email: generalRules.email.required(),
        password: generalRules.password.required(),
        confirmPassword: Joi.string()
            .valid(Joi.ref("password"))
            .required()
            .messages({
                "any.only": "confirmPassword must match password",
            }),
        phone: generalRules.phone.optional(),
        age: generalRules.age.required(),
        gender: generalRules.gender.optional(),
    })
        .or("fullName", "firstName")
        .with("firstName", "lastName"),
};

export const confirmEmailSchema = {
    body: Joi.object({
        email: generalRules.email.required(),
        otp: generalRules.otp.required(),
    }),
};

export const resendOtpSchema = {
    body: Joi.object({
        email: generalRules.email.required(),
        type: Joi.string()
            .valid(...Object.values(otpTypeEnum))
            .default(otpTypeEnum.confirmEmail),
    }),
};

export const signInSchema = {
    body: Joi.object({
        email: generalRules.email.required(),
        password: Joi.string().required(),
    }),
};

export const googleLoginSchema = {
    body: Joi.object({
        idToken: Joi.string().trim(),
        credential: Joi.string().trim(),
    })
        .or("idToken", "credential")
        .required(),
};

export const googleCallbackSchema = {
    query: Joi.object({
        code: Joi.string().trim().required(),
    }).unknown(true),
};

export const forgetPasswordSchema = {
    body: Joi.object({
        email: generalRules.email.required(),
    }),
};

export const resetPasswordSchema = {
    body: Joi.object({
        email: generalRules.email.required(),
        otp: generalRules.otp.required(),
        newPassword: generalRules.password.required(),
        confirmPassword: Joi.string()
            .valid(Joi.ref("newPassword"))
            .required()
            .messages({
                "any.only": "confirmPassword must match newPassword",
            }),
    }),
};

export const logoutSchema = {
    body: Joi.object({
        flag: Joi.string()
            .valid(...Object.values(logoutFlagEnum))
            .default(logoutFlagEnum.current),
    }),
};
