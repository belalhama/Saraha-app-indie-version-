import { AppError, asyncHandler } from "../utils/error/error.handler.js";

export const authorization = (allowedRoles = []) => {
    return asyncHandler(async (req, res, next) => {
        if (!req.user) {
            throw new AppError("Unauthorized: user context missing", 401);
        }
        if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
            throw new AppError("Forbidden: you are not authorized to access this resource", 403);
        }
        return next();
    });
};
