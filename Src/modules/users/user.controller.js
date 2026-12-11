import { Router } from "express";
import { roleEnum } from "../../enums/index.enum.js";
import { authentication } from "../../common/middleware/authentication.middleware.js";
import { authorization } from "../../common/middleware/authorization.middleware.js";
import { authLimiter } from "../../common/middleware/rateLimiter.middleware.js";
import { validation } from "../../common/middleware/validation.middleware.js";
import {
    fileValidationTypes,
    localFileUpload,
} from "../../common/utils/multer/local.multer.js";
import messageRouter from "../messages/message.controller.js";
import * as authService from "../auth/auth.service.js";
import * as authValidation from "../auth/auth.validation.js";
import * as userService from "./user.service.js";
import * as userValidation from "./user.validation.js";

const userRouter = Router();

// Nested anonymous messages router: /users/:userId/messages (Module 12: 10-Router_options.mp4)
userRouter.use("/:userId/messages", messageRouter);

// Backward-compatible auth aliases on /users
userRouter.post(
    "/SignUp",
    authLimiter,
    validation(authValidation.signUpSchema),
    authService.signUp
);
userRouter.post(
    "/SignIn",
    authLimiter,
    validation(authValidation.signInSchema),
    authService.signIn
);
userRouter.post(
    "/GoogleSignIn",
    authLimiter,
    validation(authValidation.googleLoginSchema),
    authService.signInWithGoogle
);
userRouter.post(
    "/google-signin",
    authLimiter,
    validation(authValidation.googleLoginSchema),
    authService.signInWithGoogle
);

// Public Sarahah profile link (Module 9: 2-Share_profile.mp4)
userRouter.get(
    "/share-profile/:userId",
    validation(userValidation.shareProfileSchema),
    userService.shareProfile
);

// Authenticated user endpoints
userRouter.get("/profile", authentication(), userService.getProfile);

userRouter.patch(
    "/update-profile",
    authentication(),
    validation(userValidation.updateProfileSchema),
    userService.updateProfile
);

userRouter.patch(
    "/update-password",
    authentication(),
    validation(userValidation.updatePasswordSchema),
    userService.updatePassword
);

// Multer .single() upload (Module 7 & Module 8: 2-Single_array_fields.mp4)
userRouter.patch(
    "/profile-picture",
    authentication(),
    localFileUpload({
        customPath: "users/profile",
        allowedTypes: fileValidationTypes.image,
        maxSizeMB: 5,
    }).single("attachment"),
    validation(userValidation.profilePictureSchema),
    userService.uploadProfilePicture
);

// Multer .array() upload
userRouter.patch(
    "/cover-pictures",
    authentication(),
    localFileUpload({
        customPath: "users/covers",
        allowedTypes: fileValidationTypes.image,
        maxSizeMB: 5,
    }).array("attachments", 4),
    validation(userValidation.coverPicturesSchema),
    userService.uploadCoverPictures
);

// Multer .fields() upload
userRouter.patch(
    "/profile-media",
    authentication(),
    localFileUpload({
        customPath: "users/media",
        allowedTypes: fileValidationTypes.image,
        maxSizeMB: 5,
    }).fields([
        { name: "profilePicture", maxCount: 1 },
        { name: "coverPictures", maxCount: 4 },
    ]),
    validation(userValidation.profileMediaFieldsSchema),
    userService.uploadProfileMediaFields
);

// Account freeze & admin restore (Module 5: 5-Authorization.mp4)
userRouter.delete(
    "/freeze-account",
    authentication(),
    validation(userValidation.freezeAccountSchema),
    userService.freezeAccount
);

userRouter.delete(
    "/freeze-account/:userId",
    authentication(),
    validation(userValidation.freezeAccountSchema),
    userService.freezeAccount
);

userRouter.patch(
    "/restore-account/:userId",
    authentication(),
    authorization([roleEnum.admin]),
    validation(userValidation.restoreAccountSchema),
    userService.restoreAccount
);

export default userRouter;
