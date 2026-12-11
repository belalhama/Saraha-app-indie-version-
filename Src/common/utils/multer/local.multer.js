import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { AppError } from "../error/error.handler.js";

export const fileValidationTypes = Object.freeze({
    image: ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"],
    video: ["video/mp4", "video/mpeg", "video/quicktime"],
    document: ["application/pdf", "text/plain"],
});

export const localFileUpload = ({
    customPath = "general",
    allowedTypes = fileValidationTypes.image,
    maxSizeMB = 5,
} = {}) => {
    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            const ownerSegment = req.user?._id ? String(req.user._id) : "public";
            const relativeFolder = path.posix.join("uploads", customPath, ownerSegment);
            const fullFolder = path.resolve(relativeFolder);

            if (!fs.existsSync(fullFolder)) {
                fs.mkdirSync(fullFolder, { recursive: true });
            }

            file.relativeFolder = relativeFolder;
            cb(null, fullFolder);
        },
        filename: (req, file, cb) => {
            const sanitizedOriginal = file.originalname
                .replace(/[^a-zA-Z0-9._-]/g, "_")
                .slice(-60);
            const uniqueFileName = `${Date.now()}-${Math.round(
                Math.random() * 1e9
            )}-${sanitizedOriginal}`;

            file.finalPath = path.posix.join(
                file.relativeFolder || `uploads/${customPath}`,
                uniqueFileName
            );
            cb(null, uniqueFileName);
        },
    });

    const fileFilter = (req, file, cb) => {
        if (!allowedTypes.includes(file.mimetype)) {
            return cb(
                new AppError(
                    `Unsupported file type '${file.mimetype}'. Allowed types: ${allowedTypes.join(", ")}`,
                    400
                ),
                false
            );
        }
        return cb(null, true);
    };

    return multer({
        storage,
        fileFilter,
        limits: {
            fileSize: maxSizeMB * 1024 * 1024,
        },
    });
};
