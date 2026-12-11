import { Router } from "express";
import { tokenTypeEnum } from "../../enums/index.enum.js";
import { authentication } from "../../common/middleware/authentication.middleware.js";
import { authLimiter } from "../../common/middleware/rateLimiter.middleware.js";
import { validation } from "../../common/middleware/validation.middleware.js";
import * as authService from "./auth.service.js";
import * as authValidation from "./auth.validation.js";

const authRouter = Router();

authRouter.post(
    "/signup",
    authLimiter,
    validation(authValidation.signUpSchema),
    authService.signUp
);

authRouter.patch(
    "/confirm-email",
    authLimiter,
    validation(authValidation.confirmEmailSchema),
    authService.confirmEmail
);

authRouter.post(
    "/resend-otp",
    authLimiter,
    validation(authValidation.resendOtpSchema),
    authService.resendOtp
);

authRouter.post(
    "/signin",
    authLimiter,
    validation(authValidation.signInSchema),
    authService.signIn
);

// Google Sign-In options (google-auth-library)
authRouter.post(
    "/google-signin",
    authLimiter,
    validation(authValidation.googleLoginSchema),
    authService.signInWithGoogle
);

authRouter.post(
    "/google-login",
    authLimiter,
    validation(authValidation.googleLoginSchema),
    authService.signInWithGoogle
);

authRouter.get("/google", authLimiter, authService.googleOAuthRedirect);

authRouter.get(
    "/google/callback",
    authLimiter,
    validation(authValidation.googleCallbackSchema),
    authService.googleOAuthCallback
);

authRouter.get("/google/test-page", authService.googleSignInTestPage);

authRouter.post(
    "/refresh-token",
    authentication({ tokenType: tokenTypeEnum.refresh }),
    authService.refreshToken
);

authRouter.post(
    "/forget-password",
    authLimiter,
    validation(authValidation.forgetPasswordSchema),
    authService.forgetPassword
);

authRouter.patch(
    "/reset-password",
    authLimiter,
    validation(authValidation.resetPasswordSchema),
    authService.resetPassword
);

authRouter.post(
    "/logout",
    authentication(),
    validation(authValidation.logoutSchema),
    authService.logout
);

export default authRouter;
