import path from "node:path";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import envConfig from "./config/env.config.js";
import connectDB from "./DB/connectionDB.js";
import { connectRedis, isRedisLive } from "./DB/redis/connection.redis.js";
import { globalLimiter } from "./common/middleware/rateLimiter.middleware.js";
import {
    AppError,
    globalErrorHandler,
} from "./common/utils/error/error.handler.js";
import { successResponse } from "./common/utils/response/success.response.js";
import authRouter from "./modules/auth/auth.controller.js";
import userRouter from "./modules/users/user.controller.js";
import messageRouter from "./modules/messages/message.controller.js";

const app = express();

const bootstrap = async () => {
    await connectDB();
    await connectRedis();

    // Security headers (Module 13: 4-RateLimiter_Helmet.mp4)
    app.use(
        helmet({
            crossOriginResourcePolicy: { policy: "cross-origin" },
            crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com"],
                    frameSrc: ["'self'", "https://accounts.google.com"],
                    connectSrc: ["'self'", "https://accounts.google.com"],
                    styleSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com"],
                    imgSrc: ["'self'", "data:", "https:"],
                },
            },
        })
    );

    // CORS configuration (Module 13: 3-CORS.mp4)
    app.use(
        cors({
            origin: (origin, callback) => {
                if (
                    !origin ||
                    envConfig.CORS_ORIGINS.includes("*") ||
                    envConfig.CORS_ORIGINS.includes(origin)
                ) {
                    return callback(null, true);
                }
                return callback(
                    new AppError(`Origin '${origin}' is not allowed by CORS`, 403)
                );
            },
            credentials: true,
        })
    );

    // Global rate limiter
    app.use(globalLimiter);

    // Body parsers & static uploaded files
    app.use(express.json({ limit: "2mb" }));
    app.use("/uploads", express.static(path.resolve("uploads")));

    // Health check endpoint
    app.get("/", (req, res) => {
        return successResponse({
            res,
            status: 200,
            message: "Sarahah Anonymous Messaging API is running",
            data: {
                environment: envConfig.NODE_ENV,
                redisMode: isRedisLive() ? "live" : "in-memory-fallback",
            },
        });
    });

    // Feature modules
    app.use("/auth", authRouter);
    app.use("/users", userRouter);
    app.use("/messages", messageRouter);

    // 404 handler
    app.use("{/*demo}", (req, res, next) => {
        return next(new AppError(`Invalid URL: ${req.method} ${req.originalUrl}`, 404));
    });

    // Global error handler (Module 2: 8-Error_Handler.mp4)
    app.use(globalErrorHandler);

    const server = app.listen(envConfig.PORT, () => {
        console.log(
            `[Server] Sarahah API running on http://localhost:${envConfig.PORT} (${envConfig.NODE_ENV})`
        );
    });

    return { app, server };
};

export default bootstrap;
