import envConfig from "../../../config/env.config.js";

export class AppError extends Error {
    constructor(message, statusCode = 400, details = undefined) {
        super(message, { cause: statusCode });
        this.statusCode = statusCode;
        this.details = details;
    }
}

export const asyncHandler = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch((error) => next(error));
    };
};

export const globalErrorHandler = (err, req, res, next) => {
    let statusCode = Number(err.statusCode || err.cause) || 500;
    let message = err.message || "Internal Server Error";

    // Mongoose duplicate key error
    if (err.code === 11000) {
        statusCode = 409;
        const duplicateField = Object.keys(err.keyValue || {})[0] || "field";
        message = `Duplicate value for ${duplicateField}`;
    }

    // Mongoose CastError (invalid ObjectId)
    if (err.name === "CastError") {
        statusCode = 400;
        message = `Invalid ${err.path}: ${err.value}`;
    }

    // Mongoose ValidationError
    if (err.name === "ValidationError") {
        statusCode = 400;
    }

    // JWT Errors
    if (err.name === "JsonWebTokenError") {
        statusCode = 401;
        message = "Invalid authentication token";
    }
    if (err.name === "TokenExpiredError") {
        statusCode = 401;
        message = "Authentication token has expired";
    }

    // Multer Errors
    if (err.name === "MulterError") {
        statusCode = 400;
        if (err.code === "LIMIT_FILE_SIZE") {
            message = "Uploaded file exceeds the maximum allowed size";
        } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
            message = `Unexpected upload field or too many files (${err.field || "file"})`;
        }
    }

    const responsePayload = {
        success: false,
        message,
    };

    if (err.details) {
        responsePayload.errors = err.details;
    }

    if (envConfig.NODE_ENV === "development") {
        responsePayload.stack = err.stack;
    }

    return res.status(statusCode).json(responsePayload);
};
