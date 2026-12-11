import Joi from "joi";
import { Types } from "mongoose";
import { genderEnum } from "../../../enums/index.enum.js";

// Regex rules (Module 8: 5-Regex.mp4)
export const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+=])[A-Za-z\d@$!%*?&#^()_\-+=]{8,64}$/;
export const phoneRegex = /^(\+?\d{1,3}[- ]?)?(01[0125]\d{8}|\d{10,14})$/;
export const otpRegex = /^\d{6}$/;

// Custom Mongoose ObjectId validator (Module 9: 3-Custom_validation.mp4)
export const validateObjectId = (value, helpers) => {
    if (!Types.ObjectId.isValid(value)) {
        return helpers.message("Invalid MongoDB ObjectId");
    }
    return value;
};

export const generalRules = {
    id: Joi.string().custom(validateObjectId),
    fullName: Joi.string()
        .trim()
        .min(3)
        .max(50)
        .pattern(/^[A-Za-z\u0600-\u06FF]+(\s+[A-Za-z\u0600-\u06FF]+)+$/)
        .messages({
            "string.pattern.base":
                "fullName must include at least first name and last name (Arabic or English letters)",
        }),
    firstName: Joi.string().trim().min(2).max(25),
    lastName: Joi.string().trim().min(2).max(25),
    email: Joi.string()
        .trim()
        .lowercase()
        .email({ minDomainSegments: 2, tlds: { allow: false } }),
    password: Joi.string().pattern(passwordRegex).messages({
        "string.pattern.base":
            "Password must be 8-64 characters and include uppercase, lowercase, number, and special character",
    }),
    phone: Joi.string().trim().pattern(phoneRegex).messages({
        "string.pattern.base": "Invalid phone number format",
    }),
    age: Joi.number().integer().min(13).max(100),
    gender: Joi.string().valid(...Object.values(genderEnum)),
    otp: Joi.string().pattern(otpRegex).messages({
        "string.pattern.base": "OTP must be a 6-digit numeric code",
    }),
    file: Joi.object({
        fieldname: Joi.string().required(),
        originalname: Joi.string().required(),
        encoding: Joi.string().required(),
        mimetype: Joi.string().required(),
        destination: Joi.string().required(),
        filename: Joi.string().required(),
        path: Joi.string().required(),
        finalPath: Joi.string().optional(),
        relativeFolder: Joi.string().optional(),
        size: Joi.number().positive().required(),
    }),
};
