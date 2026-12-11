import { AppError } from "../utils/error/error.handler.js";

export const validation = (schema = {}) => {
    return (req, res, next) => {
        const validationErrors = [];

        for (const key of Object.keys(schema)) {
            const target = req[key];
            const { error, value } = schema[key].validate(target, {
                abortEarly: false,
                stripUnknown: key === "body",
            });

            if (error) {
                validationErrors.push({
                    location: key,
                    issues: error.details.map((detail) => ({
                        path: detail.path.join("."),
                        message: detail.message,
                    })),
                });
            } else if (key === "body" && value !== undefined) {
                req.body = value;
            }
        }

        if (validationErrors.length > 0) {
            return next(new AppError("Validation Error", 400, validationErrors));
        }

        return next();
    };
};
